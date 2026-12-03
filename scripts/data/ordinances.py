"""Export BMA building-control ordinance areas (layer 2) that touch ย.10 to ordinances.geojson."""

import gzip
import json
import re
import sys
from pathlib import Path

import geopandas as gpd
import pandas as pd
import requests
import shapely

sys.path.insert(0, str(Path(__file__).parent))
import common as c  # noqa: E402

URL = "https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer/2/query"
RAW = c.RAW / "bma"
OUT = c.PUBLIC / "ordinances.geojson"
FIELDS = "BD_CODE,BD_FULLNAME,BD_SHORTNAME,BD_SITE,BD_URL1,OBJECTID"

# BD_CODE names one ordinance and is shared by all its zones (บริเวณที่ 1, 2 ...).
# OBJECTID is a row id of the service and can change when the BMA republishes the layer.
# Year is the year in the title (B.E.). The layer UPDATE_YEAR is 2564 on every row.
# English names are ours. Codes of ordinances we show:
SHOWN = {
    "2.1": ("Victory Monument surroundings", 2522),
    "2.2": ("Suan Chitralada Palace surroundings", 2525),
    "2.8": ("Benchakitti Park surroundings", 2547),
    "6.25": ("North-South road (Charoen Rat road)", 2540),
    "7.1": ("Retail and wholesale commercial buildings", 2548),
}
RETAIL_CODE = "7.1"
# Ordinances that touch ย.10 and are left out, with the reason.
EXCLUDED = {
    "3.1": "2502 and 2505 municipal acts, 2525 use ban. ASA marks them repealed in March 2566.",
    "7.2": "Signs only (2549). It does not limit buildings.",
}


def fetch_pages() -> list[Path]:
    RAW.mkdir(parents=True, exist_ok=True)
    files, offset = [], 0
    while True:
        f = RAW / f"layer2_{offset}.geojson"
        if not f.exists():
            r = requests.get(
                URL,
                headers=c.HEADERS,
                timeout=120,
                params={
                    "where": "1=1",
                    "outFields": FIELDS,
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


def select(raw: gpd.GeoDataFrame, y10) -> gpd.GeoDataFrame:
    """Ordinance areas (WGS84) that touch `y10`, minus EXCLUDED. One 1 m polygon per BD_CODE.

    The Thai short name loses its "พ.ศ. ..." tail, because the panel shows the year in B.E. itself.

    An area with a code that is neither in SHOWN nor in EXCLUDED stops the run, so we decide on it.
    """
    hit = raw[raw.intersects(y10)]
    unknown = set(hit.BD_CODE) - SHOWN.keys() - EXCLUDED.keys()
    if unknown:
        raise SystemExit(f"New ordinance code(s) {sorted(unknown)}. Add them to SHOWN or EXCLUDED.")
    hit = hit[hit.BD_CODE.isin(SHOWN)]
    rows = []
    for code, g in hit.to_crs(32647).groupby("BD_CODE"):
        en, year = SHOWN[code]
        rows.append(
            {
                "c": code,
                "e": en,
                "t": re.sub(r"\s*พ\.ศ\..*$", "", g.BD_SHORTNAME.iloc[0]).strip(),
                "y": year,
                "geometry": g.union_all().simplify(1.0),
            }
        )
    out = gpd.GeoDataFrame(rows, geometry="geometry", crs=32647).to_crs(4326)
    out["geometry"] = shapely.set_precision(out.geometry.values, 1e-6)
    return out


def main() -> None:
    raw = gpd.GeoDataFrame(
        pd.concat([gpd.read_file(f) for f in fetch_pages()], ignore_index=True), crs=4326
    )
    y10 = gpd.read_file(c.PUBLIC / "y10-areas.geojson").union_all()
    out = select(raw, y10)
    text = out.to_json(drop_id=True, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(text)
    print(
        "ordinances:",
        len(out),
        "of",
        len(raw),
        "size KB:",
        len(text.encode()) // 1000,
        "gzip -9 KB:",
        len(gzip.compress(text.encode(), 9)) // 1000,
    )
    print("codes:", list(out.c))


if __name__ == "__main__":
    main()
