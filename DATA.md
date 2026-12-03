# Data licences and credits

This note covers the files in `public/data/`. The MIT licence in `LICENSE` covers the code only.

The files in `public/data/` are derived from the sources below. Dates and versions come from `public/data/SOURCES.json`. This note is not legal advice.

## Sources

### Zoning, ย.10 areas and control areas

- What: the zoning polygons, the ย.10 (very high density residential zone) areas, the planned roads and the special building-control areas.
- Provider: Bangkok Metropolitan Administration (BMA), ArcGIS service at `cpudgiapp.bangkok.go.th`.
- Fetched: 2 December 2026 (zoning, ย.10 areas, planned roads) and 3 December 2026 (control-area ordinances).
- Licence: no licence stated. The data is used with credit. Check with the BMA before reuse.
- Credit: "Bangkok Metropolitan Administration".

### Buildings

- What: building outlines.
- Provider: Overture Maps Foundation.
- Version: release 2026-11-18.0.
- Licence: ODbL 1.0. Some sources inside the Overture data carry their own terms.
- Credit: "Overture Maps Foundation".

### Building heights

- What: building heights from Google Open Buildings 2.5D Temporal (`GOOGLE/Research/open-buildings-temporal/v1`), year 2023, 2 m scale.
- Provider: Google Research.
- Licence: see the dataset terms. The repository does not state the licence.
- Credit: "Google Open Buildings".

### Roads, rail and platforms

- What: road lines, rail lines and rail platforms.
- Provider: OpenStreetMap, from the Geofabrik download of `thailand-latest.osm.pbf`.
- Fetched: 2 December 2026.
- Licence: ODbL 1.0.
- Credit: "© OpenStreetMap contributors".

### Base map

- What: the map tiles and labels under the tool.
- Provider: OpenFreeMap, with OpenMapTiles data from OpenStreetMap.
- Use: loaded live from `tiles.openfreemap.org`. Not stored in this repository.
- Credit: "© OpenStreetMap contributors", "OpenFreeMap", "OpenMapTiles". The map shows this credit.

## ODbL data

The ODbL sources are Overture buildings and OpenStreetMap. The derived files in `public/data/` are a Database under the ODbL where they come from these sources. If you change and share them, share them under the same licence and keep the credits above.

The ODbL text is at https://opendatacommons.org/licenses/odbl/1-0/.
