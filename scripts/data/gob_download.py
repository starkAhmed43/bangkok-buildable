"""Google Open Buildings 2.5D Temporal building heights (2023) as 2 m GeoTIFF tiles in EPSG:32647.

Tiles lie on a 4 km grid and cover each y.10 area bbox + 1 km. Reruns skip valid tiles.
"""

import hashlib
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

import ee
import rasterio
import requests
from shapely.geometry import box
from shapely.ops import transform

sys.path.insert(0, str(Path(__file__).parent))
import common as c  # noqa: E402

DATASET = "GOOGLE/Research/open-buildings-temporal/v1"
YEAR, SCALE, TILE_M, WORKERS, TRIES = 2023, 2, 4000, 12, 6
OUT = c.RAW / "gob" / str(YEAR)
MANIFEST = c.RAW / "gob" / "manifest.json"


def tiles() -> list[tuple[int, int]]:
    """South-west corners (m) of grid tiles that touch any area bbox + 1 km."""
    shapes = [transform(c._to_utm, box(*bb)) for _, bb in c.areas()]
    xs = [v for g in shapes for v in (g.bounds[0], g.bounds[2])]
    ys = [v for g in shapes for v in (g.bounds[1], g.bounds[3])]
    return sorted(
        (x, y)
        for x in range(int(min(xs)) // TILE_M * TILE_M, int(max(xs)) + 1, TILE_M)
        for y in range(int(min(ys)) // TILE_M * TILE_M, int(max(ys)) + 1, TILE_M)
        if any(g.intersects(box(x, y, x + TILE_M, y + TILE_M)) for g in shapes)
    )


def valid(f: Path) -> bool:
    try:
        with rasterio.open(f) as r:
            return r.width == r.height == TILE_M // SCALE and r.count == 1
    except rasterio.RasterioIOError:
        return False


def image() -> ee.Image:
    t0 = int(datetime(YEAR, 1, 1, tzinfo=UTC).timestamp())
    t1 = int(datetime(YEAR + 1, 1, 1, tzinfo=UTC).timestamp())
    col = ee.ImageCollection(DATASET).filter(
        ee.Filter.rangeContains("inference_time_epoch_s", t0, t1 - 1)
    )
    return col.select("building_height").mosaic().unmask(0).toFloat()


def fetch(img: ee.Image, x: int, y: int) -> dict:
    f = OUT / f"e{x}_n{y}.tif"
    if not valid(f):
        n = TILE_M // SCALE
        params = {
            "format": "GEO_TIFF",
            "crs": "EPSG:32647",
            "crs_transform": [SCALE, 0, x, 0, -SCALE, y + TILE_M],
            "dimensions": f"{n}x{n}",
        }
        for k in range(TRIES):
            try:
                url = img.getDownloadURL(params)
                data = requests.get(url, headers=c.HEADERS, timeout=300).content
                tmp = f.with_suffix(".tmp")
                tmp.write_bytes(data)
                tmp.rename(f)
                if valid(f):
                    break
                f.unlink()
                raise ValueError("invalid tile")
            except Exception:  # noqa: BLE001
                if k == TRIES - 1:
                    raise
                time.sleep(2**k)
    data = f.read_bytes()
    return {
        "file": f.name,
        "bbox_utm47n": [x, y, x + TILE_M, y + TILE_M],
        "pixels": [TILE_M // SCALE] * 2,
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "fetched_utc": datetime.fromtimestamp(f.stat().st_mtime, UTC).isoformat(timespec="seconds"),
    }


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    ee.Initialize()
    img, grid = image(), tiles()
    print(len(grid), "tiles")
    with ThreadPoolExecutor(WORKERS) as ex:
        entries = list(ex.map(lambda t: fetch(img, *t), grid))
    MANIFEST.write_text(
        json.dumps(
            {
                "dataset": DATASET,
                "band": "building_height",
                "year": YEAR,
                "scale_m": SCALE,
                "crs": "EPSG:32647",
                "tiles": entries,
            },
            indent=1,
        )
    )
    print("MB:", round(sum(e["bytes"] for e in entries) / 1e6, 1))


if __name__ == "__main__":
    main()
