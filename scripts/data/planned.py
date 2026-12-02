"""Export BMA planned roads (layer 4) to public/data/planned-roads.geojson."""

import json
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
URL = "https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer/4/query"
RAW = ROOT / "data/raw/bma"
OUT = ROOT / "public/data/planned-roads.geojson"
HEADERS = {"User-Agent": "bangkok-buildable-data/1.0"}


def fetch_pages() -> list[Path]:
    RAW.mkdir(parents=True, exist_ok=True)
    files, offset = [], 0
    while True:
        f = RAW / f"layer4_{offset}.geojson"
        if not f.exists():
            r = requests.get(
                URL,
                headers=HEADERS,
                timeout=120,
                params={
                    "where": "1=1",
                    "outFields": "TPL_CODE,TPL_NAME,TPL_WIDTH",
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


def num(v) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def main() -> None:
    features = []
    for f in fetch_pages():
        for ft in json.loads(f.read_text())["features"]:
            p = ft["properties"]
            props = {"code": p["TPL_CODE"], "name": p["TPL_NAME"], "w": num(p["TPL_WIDTH"])}
            features.append({**ft, "properties": {k: v for k, v in props.items() if v is not None}})
    OUT.write_text(
        json.dumps(
            {"type": "FeatureCollection", "features": features},
            ensure_ascii=False,
            separators=(",", ":"),
        )
    )
    print(
        "planned roads:",
        len(features),
        "with width:",
        sum("w" in f["properties"] for f in features),
    )


if __name__ == "__main__":
    main()
