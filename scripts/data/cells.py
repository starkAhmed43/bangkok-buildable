"""Write 500 m grid cells (EPSG:32647) with buildings and roads to public/data/cells/."""

import gzip
import json
import math
import shutil
import statistics
import sys
from collections import defaultdict
from pathlib import Path

import geopandas as gpd
import numpy as np
import shapely
from shapely.geometry import box, mapping
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parent))
import common as c  # noqa: E402
import gaps  # noqa: E402
import widths  # noqa: E402

CELL = 500


def cell_of(x: float, y: float) -> tuple[int, int]:
    """Grid cell (ix, iy) of a point in EPSG:32647 metres."""
    return math.floor(x / CELL), math.floor(y / CELL)


def cell_key(ix: int, iy: int) -> str:
    return f"{ix}_{iy}"


def clean(props: dict) -> dict:
    return {
        k: (v.item() if hasattr(v, "item") else v)
        for k, v in props.items()
        if v is not None and v == v
    }


def feature(geom, props: dict) -> dict:
    return {
        "type": "Feature",
        "properties": clean(props),
        "geometry": mapping(shapely.set_precision(geom, 1e-6)),
    }


def assign(gdf: gpd.GeoDataFrame, key: str, cells: dict) -> None:
    b = gdf.to_crs(32647).bounds.to_numpy()
    ix0, iy0 = np.floor(b[:, 0] / CELL).astype(int), np.floor(b[:, 1] / CELL).astype(int)
    ix1, iy1 = np.floor(b[:, 2] / CELL).astype(int), np.floor(b[:, 3] / CELL).astype(int)
    cols = [col for col in gdf.columns if col != "geometry"]
    for i, (g, row) in enumerate(zip(gdf.geometry, gdf[cols].itertuples(index=False))):
        f = feature(g, dict(zip(cols, row)))
        for ix in range(ix0[i], ix1[i] + 1):
            for iy in range(iy0[i], iy1[i] + 1):
                cells[(ix, iy)][key].append(f)


def main() -> None:
    area_union = unary_union([box(*b) for _, b in c.areas()])
    roads = gpd.read_file(c.CACHE / "roads.gpkg")
    roads = roads[roads.intersects(area_union)].reset_index(drop=True)
    buildings = gpd.read_file(c.CACHE / "buildings.gpkg")
    geoms = list(roads.to_crs(32647).geometry)
    est0 = widths.estimate(roads, geoms)
    gap = gaps.gap_p25(
        geoms,
        est0["pair"].to_numpy(),
        buildings.to_crs(32647).geometry.to_numpy(),
        (roads["br"].notna() | roads["tn"].notna()).to_numpy(),
    )
    est = widths.apply_gap(est0, gap, roads["hw"])
    # calibration.py reads this: w is the OSM tag, we the final estimate, w0 the one before the cap.
    roads.assign(we=est["w"], w0=est0["w"], **est[["ws", "dc", "gp", "wf"]]).to_file(
        c.CACHE / "roads-width.gpkg"
    )
    roads = roads.assign(id=roads["id"].astype(str), **est[["w", "ws", "dc", "gp", "wf"]]).drop(
        columns="ref"
    )
    cells = defaultdict(lambda: {"b": [], "r": []})
    assign(buildings, "b", cells)
    assign(roads, "r", cells)
    out = c.PUBLIC / "cells"
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True)
    index, sizes, gz = [], {}, {}
    for (ix, iy), d in sorted(cells.items()):
        k = cell_key(ix, iy)
        data = json.dumps(
            {t: {"type": "FeatureCollection", "features": d[t]} for t in ("b", "r")},
            separators=(",", ":"),
        ).encode()
        (out / f"{k}.json").write_bytes(data)
        gz[k] = len(gzip.compress(data, 9))
        sizes[k] = len(data)
        w, s, e, n = (
            gpd.GeoSeries([box(ix * CELL, iy * CELL, (ix + 1) * CELL, (iy + 1) * CELL)], crs=32647)
            .to_crs(4326)
            .total_bounds
        )
        index.append({"k": k, "bbox": [round(v, 6) for v in (w, s, e, n)]})
    (out / "index.json").write_text(json.dumps(index, separators=(",", ":")))
    v = list(gz.values())
    print(
        "cells:",
        len(v),
        "gzip KB max:",
        max(v) // 1000,
        "median:",
        int(statistics.median(v)) // 1000,
        "raw total MB:",
        round(sum(sizes.values()) / 1e6, 1),
    )
    # 3x3 block around 100.5588, 13.7354
    x, y = gpd.GeoSeries(shapely.Point(100.5588, 13.7354), crs=4326).to_crs(32647).iloc[0].coords[0]
    cx, cy = cell_of(x, y)
    block = [gz.get(cell_key(cx + i, cy + j), 0) for i in (-1, 0, 1) for j in (-1, 0, 1)]
    print("9 cells around 100.5588,13.7354 gzip KB:", sum(block) // 1000, block)


if __name__ == "__main__":
    main()
