"""Overture buildings per y.10 area (bbox + 1 km) via DuckDB from S3."""

import sys
from pathlib import Path

import duckdb
import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

sys.path.insert(0, str(Path(__file__).parent))
import common as c  # noqa: E402

STAC = "https://stac.overturemaps.org/catalog.json"
FLOOR_M, DEFAULT_M = 3.2, 9.0


def height_rule(height, floors):
    """Height in metres and its source: 0 = Overture height, 1 = floors x 3.2 m, 2 = 9 m default."""
    has_h = pd.Series(height).gt(0).fillna(False).to_numpy(bool)
    has_f = pd.Series(floors).gt(0).fillna(False).to_numpy(bool)
    h = np.where(has_h, height, np.where(has_f, np.asarray(floors, float) * FLOOR_M, DEFAULT_M))
    return h, np.where(has_h, 0, np.where(has_f, 1, 2))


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
    release = latest_release()
    print("Overture release:", release)
    (c.CACHE / "overture-release.txt").write_text(release)
    con = duckdb.connect()
    con.execute(
        "INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial;"
        "SET s3_region='us-west-2'; SET threads=32;"
    )
    frames = []
    print("area  count  %height  %floors_only  %default")
    for area, bbox in c.areas():
        df = con.execute(f"SELECT * FROM read_parquet('{fetch(con, release, area, bbox)}')").df()
        n = max(len(df), 1)
        src = height_rule(df["height"], df["num_floors"])[1]
        print(area, len(df), *(round(100 * (src == k).sum() / n, 1) for k in (0, 1, 2)))
        frames.append(df)
    df = pd.concat(frames).drop_duplicates("id").reset_index(drop=True)
    h, src = height_rule(df["height"], df["num_floors"])
    gdf = gpd.GeoDataFrame(
        {
            "h": np.round(h, 1),
            "s": src,
            "f": df["num_floors"].where(df["num_floors"].gt(0)).astype("Int64"),
        },
        geometry=shapely.from_wkb(df["wkb"].map(bytes)),
        crs=4326,
    )
    # drop vertices that are collinear within 0.2 m
    utm = gdf.to_crs(32647)
    gdf.geometry = utm.simplify(0.2).to_crs(4326)
    gdf = gdf[~gdf.is_empty]
    gdf.to_file(c.CACHE / "buildings.gpkg", driver="GPKG")
    print("unique buildings:", len(gdf))


if __name__ == "__main__":
    main()
