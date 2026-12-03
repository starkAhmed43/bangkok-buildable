# .pre-commit-config.yaml

Hooks that run on each local commit. Install them with `pre-commit install`.

## How it works

| Hook | Source | What it does |
|---|---|---|
| trailing-whitespace, end-of-file-fixer, mixed-line-ending | pre-commit-hooks v6.0.0 | Fix whitespace and line endings. Skip `public/data/` |
| check-yaml, check-merge-conflict | same | Check YAML and merge markers |
| check-json | same | Check JSON. Skips `public/data/` |
| check-added-large-files | same | Block files over 2048 KB |
| ruff-check (`--fix`), ruff-format | ruff-pre-commit v0.17.6 | Lint and format Python |
| biome | local, `npx biome check --write` | Lint and format ts, tsx, js, json. Skips `public/data/` and `package-lock.json` |
| tsc | local, `npx tsc -b --noEmit` | Type check on ts and tsx changes. Takes no file names |

## Rules and decisions

- Decision 43: hooks run Ruff, Biome and a type check. Tests run in CI.
- Decision 42: processed data files are committed. The 2048 KB limit applies to them.

## Used by and uses

- Used by: git, on `git commit`
- Uses: `biome.json`, `ruff.toml`, `tsconfig.json`, `node_modules`
- See also: `.github/workflows/ci.md`

## Limits and known issues

- The biome and tsc hooks need `npm ci` first. They use `language: system`.
- A data file over 2048 KB fails the commit.
