# src/ui/AboutData.tsx
A collapsed "About the data" block at the bottom of the Site tab. It names every data source and shows the legal disclaimer.

## Inputs and outputs
- Component `AboutData`. It takes no props and renders a `<footer>` with a Radix Collapsible.

## How it works
1. The block starts closed. Nothing loads until the user opens it.
2. On first open it fetches `public/data/SOURCES.json` (`BASE_URL` + `data/SOURCES.json`).
3. It shows the Overture release, the Google Open Buildings year, the OSM date and the BMA fetch dates next to each source. The special building-control areas have their own line and date (`bma_ordinances`).
4. If the fetch fails, the dates stay blank. The source names still show.
5. A note below the list says the tool is not legal advice.

## Rules and decisions
- O57: the block names every source. The Google licence is not stated in the repository, so the text says "see the dataset terms". The BMA licence is not stated.

## Used by and uses
- Used by: `src/ui/SiteTab.tsx`
- Uses: `public/data/SOURCES.json` (written by `scripts/data/sources.py`), `@radix-ui/react-collapsible`

## Limits and known issues
- The app does not load `planned-roads.geojson`, so the zoning line does not name planned roads (O24).
- Fetch errors are ignored. The user sees no message.
- Tested by `tests/e2e/smoke.spec.ts` ("the Site tab lists the data sources and the disclaimer").
