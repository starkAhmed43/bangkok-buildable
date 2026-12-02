"""Extract roads, rail and platforms from the Geofabrik Thailand PBF for the y.10 areas (+1 km)."""

import json
import re
import sys
from pathlib import Path

import geopandas as gpd
import osmium
import requests
from shapely.geometry import LineString, Point, Polygon, box

sys.path.insert(0, str(Path(__file__).parent))
import common as c  # noqa: E402

PBF_URL = "https://download.geofabrik.de/asia/thailand-latest.osm.pbf"
PBF = c.RAW / "osm/thailand-latest.osm.pbf"
PBF_META = PBF.with_name(PBF.name + ".meta.json")  # Last-Modified header of the download
SKIP_HW = {
    "footway",
    "path",
    "cycleway",
    "steps",
    "track",
    "pedestrian",
    "bridleway",
    "corridor",
    "elevator",
    "proposed",
    "construction",
    "platform",
    "bus_stop",
    "raceway",
    "rest_area",
    "services",
    "busway",
}
RAIL = {"subway", "light_rail", "rail", "monorail"}
PT_KEYS = ("train", "subway", "light_rail", "monorail")


def download() -> None:
    if PBF.exists():
        return
    PBF.parent.mkdir(parents=True, exist_ok=True)
    tmp = PBF.with_suffix(".part")
    with requests.get(PBF_URL, headers=c.HEADERS, stream=True, timeout=60) as r:
        r.raise_for_status()
        PBF_META.write_text(json.dumps({"last_modified": r.headers.get("Last-Modified")}))
        with tmp.open("wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)
    tmp.rename(PBF)


def width(v):
    m = re.match(r"\s*(\d+(?:[.,]\d+)?)\s*(m)?\s*$", v or "")
    return float(m[1].replace(",", ".")) if m else None


def to_int(v):
    m = re.match(r"\s*(\d+)", v or "")
    return int(m[1]) if m else None


def main() -> None:
    download()
    boxes = [b for _, b in c.areas()]
    ww, ss, ee, nn = (
        min(b[0] for b in boxes),
        min(b[1] for b in boxes),
        max(b[2] for b in boxes),
        max(b[3] for b in boxes),
    )
    allbox = box(ww, ss, ee, nn)
    roads, rail, plat = [], [], []
    fp = osmium.FileProcessor(PBF).with_locations()
    for o in fp:
        t = o.tags
        if o.is_node():
            if (
                t.get("railway") == "station"
                and o.location.valid()
                and allbox.contains(Point(o.lon, o.lat))
            ):
                plat.append(
                    {
                        "osmId": o.id,
                        "name": t.get("name"),
                        "nameEn": t.get("name:en"),
                        "kind": "station",
                        "geometry": Point(o.lon, o.lat),
                    }
                )
            continue
        if not o.is_way():
            continue
        hw, rw, pt = t.get("highway"), t.get("railway"), t.get("public_transport")
        is_plat = rw == "platform" or (pt == "platform" and any(t.get(k) == "yes" for k in PT_KEYS))
        is_rail = rw in RAIL | {"construction", "proposed"}
        is_road = hw and hw not in SKIP_HW
        if not (is_road or is_rail or is_plat):
            continue
        coords = [(n.lon, n.lat) for n in o.nodes if n.location.valid()]
        if len(coords) < 2:
            continue
        xs, ys = [p[0] for p in coords], [p[1] for p in coords]
        if max(xs) < ww or min(xs) > ee or max(ys) < ss or min(ys) > nn:
            continue
        name, name_en = t.get("name"), t.get("name:en")
        if is_plat:
            closed = coords[0] == coords[-1] and len(coords) >= 4
            plat.append(
                {
                    "osmId": o.id,
                    "name": name,
                    "nameEn": name_en,
                    "kind": "platform",
                    "geometry": Polygon(coords) if closed else LineString(coords),
                }
            )
        elif is_rail:
            mode = t.get(rw) if rw in ("construction", "proposed") else rw
            if mode not in RAIL:
                continue
            rail.append(
                {
                    "osmId": o.id,
                    "name": name,
                    "nameEn": name_en,
                    "railway": mode,
                    "status": "operating" if rw in RAIL else "construction",
                    "line": t.get("ref") or t.get("line"),
                    "geometry": LineString(coords),
                }
            )
        elif is_road:
            roads.append(
                {
                    "id": o.id,
                    "n": name,
                    "ne": name_en,
                    "hw": hw,
                    "w": width(t.get("width")),
                    "ln": to_int(t.get("lanes")),
                    "ow": 1 if t.get("oneway") in ("yes", "1", "true") else None,
                    "br": t.get("bridge") if t.get("bridge") not in (None, "no") else None,
                    "tn": t.get("tunnel") if t.get("tunnel") not in (None, "no") else None,
                    "ly": to_int(t.get("layer")) if to_int(t.get("layer")) else None,
                    "geometry": LineString(coords),
                }
            )
    c.CACHE.mkdir(parents=True, exist_ok=True)
    gpd.GeoDataFrame(roads, crs=4326).to_file(c.CACHE / "roads.gpkg", driver="GPKG")
    for name, rows in (("rail", rail), ("platforms", plat)):
        g = gpd.GeoDataFrame(rows, crs=4326)
        g = g[g.intersects(allbox)]
        g.to_file(c.PUBLIC / f"{name}.geojson", driver="GeoJSON", COORDINATE_PRECISION=6)
        print(name, len(g))
    print("roads in bbox:", len(roads))
    r = gpd.read_file(c.CACHE / "roads.gpkg")
    for area, b in c.areas():
        print("area", area, "roads:", int(r.intersects(box(*b)).sum()))


if __name__ == "__main__":
    main()
