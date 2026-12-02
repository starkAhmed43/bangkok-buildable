"""Shared paths and area helpers."""

import json
from pathlib import Path

import pyproj
from shapely.geometry import box
from shapely.ops import transform

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public/data"
RAW = ROOT / "data/raw"
CACHE = ROOT / "data/cache"
HEADERS = {"User-Agent": "bangkok-buildable-data/1.0"}

_to_utm = pyproj.Transformer.from_crs(4326, 32647, always_xy=True).transform
_to_ll = pyproj.Transformer.from_crs(32647, 4326, always_xy=True).transform


def expand_bbox(bbox, metres: float = 1000.0):
    """Grow a lon/lat bbox by `metres` on every side. Returns (w, s, e, n)."""
    g = transform(_to_utm, box(*bbox)).buffer(metres, join_style=2)
    return transform(_to_ll, g).bounds


def areas() -> list[tuple[int, tuple[float, float, float, float]]]:
    """(areaId, bbox + 1 km) for each y.10 area."""
    fc = json.loads((PUBLIC / "y10-areas.geojson").read_text())
    return [
        (f["properties"]["areaId"], expand_bbox(f["properties"]["bbox"])) for f in fc["features"]
    ]
