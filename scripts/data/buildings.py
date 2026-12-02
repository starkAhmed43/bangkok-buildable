"""Overture buildings per y.10 area (bbox + 1 km) via DuckDB from S3."""

import os
import sys
from pathlib import Path

import duckdb
import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
import shapely
from affine import Affine
from rasterio.features import geometry_mask
from rasterio.merge import merge

sys.path.insert(0, str(Path(__file__).parent))
import common as c  # noqa: E402

STAC = "https://stac.overturemaps.org/catalog.json"
FLOOR_M, DEFAULT_M, GOOGLE_MIN_M, SCALE_M = 3.2, 9.0, 2.5, 2


def height_rule(height, floors, google=None):
    """Height in metres and its source.

    0 = Overture height, 1 = floors x 3.2 m, 2 = Google 2023 p90 (>= 2.5 m), 3 = 9 m default.
    """
    has_h = pd.Series(height).gt(0).fillna(False).to_numpy(bool)
    has_f = pd.Series(floors).gt(0).fillna(False).to_numpy(bool)
    g = np.full(len(has_h), np.nan) if google is None else np.asarray(google, float)
    has_g = g >= GOOGLE_MIN_M
    h = np.where(
        has_h,
        height,
        np.where(has_f, np.asarray(floors, float) * FLOOR_M, np.where(has_g, g, DEFAULT_M)),
    )
    return h, np.where(has_h, 0, np.where(has_f, 1, np.where(has_g, 2, 3)))


def google_p90(geoms, arr, origin) -> np.ndarray:
    """90th percentile of non-zero pixels inside each footprint, NaN if none.

    `arr` is a north-up grid of 2 m pixels (EPSG:32647) whose top-left corner is `origin` (x, y).
    Pixels count when their centre is inside the footprint. A footprint with no pixel centre
    uses all touched pixels.
    """
    x0, y0 = origin
    out = np.full(len(geoms), np.nan)
    for i, g in enumerate(geoms):
        minx, miny, maxx, maxy = g.bounds
        c0, c1 = (
            max(int((minx - x0) // SCALE_M), 0),
            min(int((maxx - x0) // SCALE_M) + 1, arr.shape[1]),
        )
        r0, r1 = (
            max(int((y0 - maxy) // SCALE_M), 0),
            min(int((y0 - miny) // SCALE_M) + 1, arr.shape[0]),
        )
        if c0 >= c1 or r0 >= r1:
            continue
        win = arr[r0:r1, c0:c1]
        t = Affine(SCALE_M, 0, x0 + c0 * SCALE_M, 0, -SCALE_M, y0 - r0 * SCALE_M)
        mask = geometry_mask([g], win.shape, t, invert=True)
        if not mask.any():
            mask = geometry_mask([g], win.shape, t, invert=True, all_touched=True)
        v = win[mask]
        v = v[v > 0]
        if len(v):
            out[i] = np.percentile(v, 90)
    return out


def google_heights(geoms_utm) -> np.ndarray:
    """Google p90 per footprint from the downloaded 2023 tiles."""
    files = sorted((c.RAW / "gob/2023").glob("*.tif"))
    srcs = [rasterio.open(f) for f in files]
    arr, t = merge(srcs, nodata=0)
    for s in srcs:
        s.close()
    return google_p90(geoms_utm, arr[0], (t.c, t.f))


def latest_release() -> str:
    import requests

    return requests.get(STAC, headers=c.HEADERS, timeout=60).json()["latest"]


def fetch(con, release: str, area: int, bbox) -> Path:
    f = c.CACHE / "overture" / release / f"{area}.parquet"
    if f.exists():
        return f
    f.parent.mkdir(parents=True, exist_ok=True)
    w, s, e, n = bbox
    tmp = f.with_suffix(".tmp")
    con.execute(f"""
        COPY (SELECT id, height, num_floors, ST_AsWKB(geometry) AS wkb
              FROM read_parquet('s3://overturemaps-us-west-2/release/{release}/theme=buildings/type=building/*',
                                filename=false, hive_partitioning=false)
              WHERE bbox.xmin <= {e} AND bbox.xmax >= {w} AND bbox.ymin <= {n} AND bbox.ymax >= {s})
        TO '{tmp}' (FORMAT parquet)""")
    tmp.rename(f)
    return f


def main() -> None:
    cached = c.CACHE / "overture-release.txt"
    # OVERTURE_RELEASE pins the release. Otherwise use the cached one, or the latest.
    release = os.environ.get("OVERTURE_RELEASE") or (
        cached.read_text().strip() if cached.exists() else latest_release()
    )
    print("Overture release:", release)
    cached.parent.mkdir(parents=True, exist_ok=True)
    cached.write_text(release)
    con = duckdb.connect()
    con.execute(
        "INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial;"
        "SET s3_region='us-west-2'; SET threads=32;"
    )
    frames = {
        area: con.execute(f"SELECT * FROM read_parquet('{fetch(con, release, area, bbox)}')").df()
        for area, bbox in c.areas()
    }
    df = pd.concat(frames.values()).drop_duplicates("id").reset_index(drop=True)
    gdf = gpd.GeoDataFrame(
        {"id": df["id"]}, geometry=shapely.from_wkb(df["wkb"].map(bytes)), crs=4326
    ).to_crs(32647)
    google = google_heights(list(gdf.geometry))
    h, src = height_rule(df["height"], df["num_floors"], google)
    gdf["h"], gdf["s"] = np.round(h, 1), src
    gdf["f"] = df["num_floors"].where(df["num_floors"].gt(0)).astype("Int64")
    print("area  count  %s0 %s1 %s2 %s3 (after merge)")
    for area, d in frames.items():
        s_area = gdf.loc[gdf["id"].isin(d["id"]), "s"]
        print(area, len(s_area), *(round(100 * (s_area == k).mean(), 1) for k in range(4)))
    # drop vertices that are collinear within 0.2 m
    gdf.geometry = gdf.simplify(0.2)
    gdf = gdf[~gdf.is_empty].drop(columns="id").to_crs(4326)
    gdf.to_file(c.CACHE / "buildings.gpkg", driver="GPKG")
    print(
        "unique buildings:",
        len(gdf),
        " all areas % s0-s3:",
        [round(100 * (gdf.s == k).mean(), 1) for k in range(4)],
    )


if __name__ == "__main__":
    main()
