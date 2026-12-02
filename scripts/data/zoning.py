"""Export BMA land-use zoning polygons (layer 1) to public/data/{zoning,y10-areas}.geojson."""

import gzip
import json
import re
from collections import Counter
from pathlib import Path

import geopandas as gpd
import requests

ROOT = Path(__file__).resolve().parents[2]
URL = "https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer/1/query"
RAW = ROOT / "data/raw/bma"
OUT = ROOT / "public/data"
THAI_DIGITS = str.maketrans("๐๑๒๓๔๕๖๗๘๙", "0123456789")
HEADERS = {"User-Agent": "bangkok-buildable-data/1.0"}


def fetch_pages() -> list[Path]:
    RAW.mkdir(parents=True, exist_ok=True)
    files, offset = [], 0
    while True:
        f = RAW / f"layer1_{offset}.geojson"
        if not f.exists():
            r = requests.get(
                URL,
                headers=HEADERS,
                timeout=120,
                params={
                    "where": "1=1",
                    "outFields": "*",
                    "outSR": 4326,
                    "f": "geojson",
                    "resultOffset": offset,
                    "resultRecordCount": 1000,
                    "orderByFields": "OBJECTID",
                },
            )
            r.raise_for_status()
            f.write_bytes(r.content)
        n = len(json.loads(f.read_text())["features"])
        if n == 0:
            f.unlink()
            return files
        files.append(f)
        offset += n


def normalize_zone(z) -> str:
    """Zone code with Thai digits turned into ASCII digits and all whitespace removed."""
    return re.sub(r"\s+", "", str(z).translate(THAI_DIGITS))


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def main() -> None:
    gdf = gpd.GeoDataFrame(pd_concat([gpd.read_file(f) for f in fetch_pages()]), crs=4326)
    print("raw columns:", list(gdf.columns))
    oid = next((c for c in gdf.columns if c.upper() in ("OBJECTID", "FID")), None)
    out = gpd.GeoDataFrame(
        {
            "zone": gdf["LUP_ZONE"].map(normalize_zone),
            "far": gdf["LUP_FAR"].map(num),
            "osrPct": gdf["LUP_OSR"].map(num),
            "subzone": gdf["LUP_SUBZON"].map(
                lambda s: str(s).strip() or None if s is not None and s == s else None
            ),
            "colour": gdf["LUP_COLOUR"],
            "id": gdf["LUP_ID"].where(gdf["LUP_ID"].notna(), gdf[oid] if oid else None),
        },
        geometry=gdf.geometry,
        crs=4326,
    )
    OUT.mkdir(parents=True, exist_ok=True)
    out["geometry"] = out.to_crs(32647).simplify(2.0).to_crs(4326)  # y10 areas share these edges
    path = OUT / "zoning.geojson"
    slim = out.drop(columns=["id", "subzone"])
    write(slim, path)
    raw = path.read_bytes()
    print(
        "features:",
        len(slim),
        "size KB:",
        len(raw) // 1000,
        "gzip -9 KB:",
        len(gzip.compress(raw, 9)) // 1000,
    )
    print("zones:", dict(sorted(Counter(slim.zone).items())))
    y10(out)


def pd_concat(frames):
    import pandas as pd

    return pd.concat(frames, ignore_index=True)


def write(gdf, path: Path) -> None:
    gdf.to_file(path, driver="GeoJSON", COORDINATE_PRECISION=6, RFC7946=False)


def y10(zoning: gpd.GeoDataFrame) -> None:
    y = zoning[zoning.zone == "ย.10"].copy()
    y["lon"] = y.to_crs(32647).geometry.centroid.x
    y = y.sort_values("lon").reset_index(drop=True)
    y["areaId"] = y.index + 1
    y["areaM2"] = y.to_crs(32647).area.round(1)
    y["bbox"] = y.geometry.map(lambda g: [round(v, 6) for v in g.bounds])
    y = y.drop(columns="lon")
    path = OUT / "y10-areas.geojson"
    write(y.drop(columns="bbox"), path)
    fc = json.loads(path.read_text())
    for f, b in zip(fc["features"], y.bbox):
        f["properties"]["bbox"] = b
    path.write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")))
    print("y10 areas:", len(y))
    for r in y.itertuples():
        print(r.areaId, r.areaM2, r.far, r.osrPct, r.bbox)


if __name__ == "__main__":
    main()
