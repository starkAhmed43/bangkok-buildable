# environment.yml

Conda environment `bkk`. It holds the Python data pipeline, Node, and the lint tools.

## Inputs and outputs

Create it with `conda env create -f environment.yml`, then `conda activate bkk`.

| Group | Packages (from conda-forge) |
|---|---|
| Runtime | python 3.12, nodejs 22 |
| Geodata | duckdb 2.0, geopandas 1.2, shapely 2.2, pyproj 3.8, pyogrio 0.13, pyosmium 4.3 |
| Data | numpy 2.5, pandas 3.1, requests 2.34 |
| Tools | pre-commit 4.7, ruff 0.17, pytest 9.2, pip |
| Pip | rasterio 1.5, affine 3.0, earthengine-api 1.7 |

## Used by and uses

- Used by: `scripts/data/run_all.sh` (`conda run -n bkk`), `scripts/samples/pick_samples.py`, a person at setup
- Uses: conda-forge
- See also: `.github/workflows/ci.md`, `pre-commit-config.md`

## Limits and known issues

- `ruff` here (0.17) must match the version in `ci.yml` and `.pre-commit-config.yaml` (0.17.6).
- `earthengine-api` is needed only for `gob_download.py`. Its login is not part of the file.
