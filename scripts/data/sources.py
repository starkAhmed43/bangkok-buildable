"""Write public/data/SOURCES.json: where the data came from, when, and how much of it there is."""

import hashlib
import json
import sys
from datetime import UTC, datetime
from pathlib import Path

import pyogrio

sys.path.insert(0, str(Path(__file__).parent))
import common as c  # noqa: E402
from osm import PBF  # noqa: E402

PBF_META = PBF.with_name(PBF.name + ".meta.json")


def utc(ts: float) -> str:
    return datetime.fromtimestamp(ts, UTC).strftime("%Y-%m-%d")


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        while chunk := f.read(1 << 20):
            h.update(chunk)
    return h.hexdigest()


def pbf_date() -> tuple[str, str]:
    """Geofabrik Last-Modified if the download recorded it, else the file date."""
    if PBF_META.exists() and (lm := json.loads(PBF_META.read_text()).get("last_modified")):
        return datetime.strptime(lm, "%a, %d %b %Y %H:%M:%S %Z").strftime(
            "%Y-%m-%d"
        ), "Last-Modified"
    return utc(PBF.stat().st_mtime), "file mtime"


def count(path: Path) -> int:
    if path.suffix == ".gpkg":
        return int(pyogrio.read_info(path)["features"])
    return len(json.loads(path.read_text())["features"])


def main() -> None:
    date, date_from = pbf_date()
    pages = list((c.RAW / "bma").glob("layer1_*.geojson"))
    planned = list((c.RAW / "bma").glob("layer4_*.geojson"))
    ordinances = list((c.RAW / "bma").glob("layer2_*.geojson"))
    sources = {
        "overture": {"release": (c.CACHE / "overture-release.txt").read_text().strip()},
        "osm": {"file": PBF.name, "date": date, "date_from": date_from, "sha256": sha256(PBF)},
        "google_open_buildings": {
            "dataset": json.loads((c.RAW / "gob/manifest.json").read_text())["dataset"],
            "year": 2023,
            "scale_m": 2,
        },
        "bma": {"fetched": utc(min(p.stat().st_mtime for p in pages))},
        "bma_planned_roads": {"fetched": utc(min(p.stat().st_mtime for p in planned))},
        "bma_ordinances": {"fetched": utc(min(p.stat().st_mtime for p in ordinances))},
        "counts": {
            "zoning": count(c.PUBLIC / "zoning.geojson"),
            "y10_areas": count(c.PUBLIC / "y10-areas.geojson"),
            "buildings": count(c.CACHE / "buildings.gpkg"),
            "roads": count(c.CACHE / "roads.gpkg"),
            "rail": count(c.PUBLIC / "rail.geojson"),
            "planned_roads": count(c.PUBLIC / "planned-roads.geojson"),
            "ordinances": count(c.PUBLIC / "ordinances.geojson"),
            "platforms": count(c.PUBLIC / "platforms.geojson"),
            "cells": len(json.loads((c.PUBLIC / "cells/index.json").read_text())),
        },
    }
    (c.PUBLIC / "SOURCES.json").write_text(json.dumps(sources, indent=2) + "\n")
    print(json.dumps(sources, indent=2))


if __name__ == "__main__":
    main()
