# Bangkok Buildable

A web tool that shows what you may build on a plot in Bangkok zone ย.10 (very high density residential zone).

Live tool: https://starkahmed43.github.io/bangkok-buildable/

![The Designs tab: the limiting rule, what-ifs and a concept design with a pass result](docs/guide/figures/panel-designs.png)

## What it does

- You draw a plot on the map or pick a sample plot.
- It finds the zone and the roads next to the plot.
- It shows the rules that apply, with the clause for each rule.
- It shows the 3D envelope, the largest volume the rules allow.
- It builds concept designs with a pass or fail checklist, the limiting rule and what-ifs.
- It also draws shadows and applies the setback from a canal that you mark.

## Not legal advice

This tool does not give legal advice or a building permit. Check with the BMA (Bangkok Metropolitan Administration) before you rely on a result.

## Scope and limits

- Only zone ย.10 is checked. Other zones show as a preview.
- Road widths and building heights are estimates. Confirm the road widths on site.
- Special building-control areas show a warning. The tool does not check their limits.
- The tool cannot find canals. You mark them.

The guide lists all limits in chapter "Limits of the tool".

## Docs

- [Guide in plain language](docs/guide/how-it-works.pdf)
- [Code documentation](docs/documentation/README.md)
- [Decision log](docs/decisions.md)
- [Data pipeline](scripts/data/README.md)

## Run locally

```
conda env create -f environment.yml
conda activate bkk
npm ci
npm run dev
```

Run the tests:

```
npm test
npx playwright install chromium
npm run e2e
```

Rebuild the data:

```
scripts/data/run_all.sh
```

The rebuild needs Earth Engine access for the Google building heights. Without it, the run stops at the buildings step. See the data pipeline docs.

## Tech

React, Vite, TypeScript, MapLibre, three.js, Terra Draw, Turf and Clipper2. The rule engine runs in a Web Worker.

## Licence

The code is under the MIT licence. See [LICENSE](LICENSE). The data keeps the licences of its sources. See [DATA.md](DATA.md).

## Credits

- Zoning, planned roads and control areas: Bangkok Metropolitan Administration
- Buildings: Overture Maps Foundation
- Building heights: Google Open Buildings
- Roads, rail and platforms: © OpenStreetMap contributors
- Base map: OpenFreeMap and OpenMapTiles
