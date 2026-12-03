# .github/workflows/ci.yml

GitHub Actions workflow. It checks every push and pull request to `main`, and deploys to GitHub Pages on a push to `main`.

## How it works

Triggers: push and pull request on `main`. Permissions: `contents: read`. Actions are pinned by commit hash.

| Job | Needs | Steps |
|---|---|---|
| `lint` | none | `npm ci`, `npx biome ci .`, `npx tsc -b --noEmit`, Ruff check (0.17.6), Ruff format check |
| `test` | `lint` | `npm test`, `npm run build`, install Chromium, `npm run e2e`, upload `dist` as Pages artifact (push to `main` only) |
| `data` | `lint` | Python 3.12, `pip install` of the data libraries, `pytest scripts/data/tests` |
| `deploy` | `test`, `data` | `actions/deploy-pages`, on push to `main` only |

Node is version 22.

## Rules and decisions

- Decision 35: CI runs unit, golden and Playwright tests before deploy.
- Decision 43: Biome, Ruff and the type check run in hooks and again in CI.
- Decision 41: the overnight build is local only. Nothing deploys until a push to `main`.

## Used by and uses

- Used by: GitHub
- Uses: `package.json` scripts, `scripts/data/tests`, `.pre-commit-config.yaml` (same Ruff version)

## Limits and known issues

- The `data` job installs unpinned packages with pip. `environment.yml` pins versions, so versions can differ between CI and local.
- `earthengine-api` is not installed in CI. The tests do not import `gob_download.py`.
- The pip cache key uses `ci.yml` itself.
