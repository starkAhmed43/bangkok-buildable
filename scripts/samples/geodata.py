"""Load the ย.10 areas, roads, buildings and platforms in EPSG:32647 metres."""

import json
from functools import cache
from pathlib import Path

from pyproj import Transformer
from shapely import STRtree
from shapely.geometry import LineString, shape
from shapely.ops import transform, unary_union

DATA = Path(__file__).resolve().parents[2] / "public" / "data"
TO_M = Transformer.from_crs(4326, 32647, always_xy=True).transform
TO_LL = Transformer.from_crs(32647, 4326, always_xy=True).transform
DEFAULT_WIDTH_M = 6  # same default as src/data/cells.ts


def metric(geom):
    return transform(TO_M, geom)


@cache
def areas() -> dict[int, object]:
    fc = json.loads((DATA / "y10-areas.geojson").read_text())
    return {f["properties"]["areaId"]: metric(shape(f["geometry"])) for f in fc["features"]}


@cache
def platforms() -> list[tuple[str, object]]:
    fc = json.loads((DATA / "platforms.geojson").read_text())
    return [
        (f["properties"].get("nameEn") or f["properties"].get("name"), metric(shape(f["geometry"])))
        for f in fc["features"]
        if f["properties"]["status"] == "operating"
    ]


@cache
def world():
    """Roads by id and one tree of building polygons, from every cell file."""
    roads, seen, blds = {}, set(), []
    for p in sorted((DATA / "cells").glob("*_*.json")):
        cell = json.loads(p.read_text())
        for f in cell["r"]["features"]:
            pr = f["properties"]
            if pr["id"] in roads:
                continue
            roads[pr["id"]] = {
                "id": pr["id"],
                "name": pr.get("ne") or pr.get("n"),
                "w": pr.get("w", DEFAULT_WIDTH_M),
                "ws": pr.get("ws", 2),
                "hw": pr.get("hw"),
                "dc": pr.get("dc"),
                "line": metric(LineString(f["geometry"]["coordinates"])),
            }
        for f in cell["b"]["features"]:
            g = metric(shape(f["geometry"]))
            if g.wkb_hex in seen:
                continue
            seen.add(g.wkb_hex)
            blds.extend(getattr(g, "geoms", [g]))
    return roads, blds, STRtree(blds)


def building_share(poly, tree, blds) -> float:
    hits = [blds[i] for i in tree.query(poly)]
    return unary_union(hits).intersection(poly).area / poly.area if hits else 0.0
