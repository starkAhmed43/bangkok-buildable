> Researcher report, 2 Dec 2026. Web content, secondary unless marked. Unverified by the primary agent except where research/bma-zoning-service.md says so.
# Research report: data and web stack for the Bangkok zoning-envelope tool (2 Dec 2026)

Limits of this run:
- I could not run live counts on OSM, because Overpass returned 502 and the ohsome v2 API needs a key and POST.
- I could not reach data.go.th (403 or certificate error) or landsmaps.dol.go.th (timeout).
- Items I could not confirm are labelled as such.

## 1. Zoning map data

**Plan in force today: the 2013 plan.** It is the third revision, B.E. 2556 (ผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2556).
- The fourth revision (ฉบับปรับปรุงครั้งที่ 4) is still a draft, in its 90-day public notice stage. [Nation Thailand, 25 Sep 2026](https://www.nationthailand.com/thailand/bangkok/40071451) (secondary). It expects the draft to take effect around mid-2027.
- A search summary of Thairath/Thai PBS says the committee approved the draft on 9 Apr 2026. The same summary gives the notice period as 10 Aug to 9 Nov 2026 and enforcement in 2027 (secondary, snippets only, not fetched).
- Conflict: [Wikipedia](https://en.wikipedia.org/wiki/Bangkok_Comprehensive_Plan) says the notice starts in June 2026. Its citation does not support that date. I treat the Aug–Nov dates as more likely (unverified).
- Re-check legal status before launch. The notice period has ended and petitions are under review.

**BMA ArcGIS REST service (confirmed live, 2 Dec 2026).**
- Base: `https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer`
- ArcGIS Server version 11.5. Spatial reference WKID 32647 (UTM 47N). Capabilities: Map, Query, Data.
- Query formats: JSON, geoJSON, PBF. `maxRecordCount` is 1000, so page with `resultOffset`.
- Layers:

| Layer ID | Name | Gloss |
|---|---|---|
| 1 | แผนผังข้อกำหนดการใช้ประโยชน์ที่ดิน | Land-use zoning polygons. Core layer. |
| 2 | ข้อบัญญัติควบคุมการก่อสร้างอาคาร | Building control ordinance areas (BDCTL_POLYGON). |
| 3 | ผังโครงข่ายการคมนาคมและขนส่ง | Transport network plan. |
| 4–5 | แผนผังแสดงโครงการคมนาคมและขนส่ง | Planned road projects, line and area. |
| 6–8 | แผนผังแสดงที่โล่ง | Open space. |
| 9–12 | Utility, treatment and drainage projects | |

- Layer 1 fields:
  - Zone codes: `LUP_ZONE` (for example ย.๕), `LUP_SUBZON`, `LUP_ID`, `LUP_USE`.
  - Numeric limits: `LUP_FAR`, `LUP_OSR`, `LUP_F_SETB`, `LUP_S_SETB`, `LUP_R_SETB`, `LUP_MIN_LO`, `LUP_MAX_HE`.
  - Colour and description: `LUP_COLOUR`, `LUP_DEST`.
  - Links: `LAW_URL`, `TABLE_URL`.
- Sample values from three features: FAR 1 / OSR 40 / setbacks 2, 1, 2 m / max height 12. The `LUP_F_SETB` field is documented as the front setback (ที่ว่างด้านหน้าอาคาร).
- Plan shown: the renderer lists ย.1–ย.10 and the other 2013-plan codes. There is no ย.11. The draft adds ย.11 (secondary, [checkraka summary](https://www.checkraka.com/house/article/141798/)). I conclude the service shows the 2013 plan.
- The layer has no year or edition field.
- The `LAW_URL` values are Google Drive links to the regulation PDFs.
- Use a short sample query to see the returned values:
  `.../MapServer/1/query?where=1%3D1&outFields=*&returnGeometry=false&resultRecordCount=3&f=geojson`
- For geometry, add `outSR=4326&f=geojson`. This is my suggestion; I did not test it.
- Licence: not stated on the service. The data.go.th listing for BDCTL_POLYGON (title "BDCTL_POLYGON", owner BMA City Planning, release 31 Aug 2022) shows no licence in the search summary. I could not open the page. Treat the licence as unverified. Ask BMA.
- CORS for browser calls is unknown. I did not test it.
- Safe design: a one-time export to static GeoJSON or PMTiles, plus a link to the source.
- The server returned 403 on the folder listing. Single-service queries work.

**Draft revision 4 GIS data:** I found no GIS download or service for the draft. The BMA service shows the 2013 plan. Unverified. Ask BMA City Planning.

**Other portals.**
- [data.go.th](https://data.go.th) is the national portal. It hosts BDCTL_POLYGON and a BMA datasets list. It blocked my fetches.
- DPT launched "DPT Town Square" (townsquare.dpt.go.th) on 25 Dec 2025 (secondary, search snippet). I found no DPT shapefile or WMS for the Bangkok plan.
- data.bangkok.go.th: I could not confirm a zoning dataset there.

## 2. Buildings

OSM figures for Bangkok are **not obtained**. The only numbers I found are global (secondary). Fewer than 13 million of about 201 million OSM buildings had height info as of a 2020-era [Mapbox post](https://blog.mapbox.com/mapping-3d-building-features-in-openstreetmap-7685ee12712a). Another source says height attributes exist for fewer than 5% of structures ([MDPI Remote Sensing 17(7) 1204](https://mdpi.com/2072-4292/17/7/1204)).

- **Action:** run one Overpass or Geofabrik count per district (`building=*`, `height=*`, `building:levels=*`) in the one-time preprocessing step.
- The MDPI Bangkok paper uses Overture and OSM. Its height model reached MAE 3.91 m and RMSE 9.34 m, from ALOS AW3D30 (secondary).
- It says Bangkok has an open footprint layer but lacks height data (secondary, search snippet).

| Dataset | Latest version | Date | Height | Licence | Access |
|---|---|---|---|---|---|
| Overture buildings | 2026-11-18.0, schema v2.0.0 ([release calendar](https://docs.overturemaps.org/release-calendar/)) | 18 Nov 2026. The page was last updated 9 Nov, so I could not confirm the release shipped. A 2026-12-16.0 release is proposed. | Uneven. Sources are OSM, Esri, Microsoft, Google, USGS. | ODbL for the theme ([attribution](https://docs.overturemaps.org/attribution/)). Sources are ODbL, CC BY 4.0 and others. | PMTiles: `https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-11-18.0/buildings.pmtiles` ([docs](https://docs.overturemaps.org/examples/overture-tiles/)). The docs say the tiles are for inspection, not production. |
| Google Open Buildings v3 (2D) | v3 ([site](https://sites.research.google/gr/open-buildings/)) | Inference run May 2023. No release date on the page. | None | CC BY 4.0 or ODbL | Thailand included. CSV by S2 cell, WKT geometry. Earth Engine and HDX also. |
| Google Open Buildings 2.5D Temporal | v1, 2016–2023 ([site](https://sites.research.google/gr/open-buildings/temporal)) | No release date on the page. | Yes, raster at about 4 m effective resolution | CC BY 4.0 or ODbL | Thailand included. Earth Engine or GCS bucket `open-buildings-temporal-data/v1`. Raster, not footprints. |
| Microsoft GlobalMLBuildingFootprints | Updated 12 Nov 2026 ([GitHub](https://github.com/microsoft/GlobalMLBuildingFootprints)) | 12 Nov 2026 | ML estimate. Missing values are now `null`, formerly -1. | CDLA Permissive 2.0 | `dataset-links.csv` index, gzipped GeoJSON by quadkey. I could not confirm Thailand from the page. |
| GlobalBuildingAtlas | Paper v1 | 4 Jun 2025 ([arXiv 2506.04106](https://arxiv.org/abs/2506.04106)) | 3 m height maps, RMSE 1.5–8.9 m by continent | Unverified | Download location not stated. |
| Thai government 3D city model | None found | | | | BMA has a "3D city planning map" and a physical model of about 80 km² (secondary, search snippets). I found no open dataset. |

Other facts:
- Overture ranks sources in this order: OSM, Esri, high-precision Google, Microsoft, low-precision Google ([Overture docs](https://docs.overturemaps.org/guides/buildings/)).
- A World Bank page uses Google 2.5D as a low-confidence height fallback (secondary).
- Recommendation: use the Overture PMTiles for footprints in the browser. Do a one-time Bangkok extract with heights, and fall back to a default height for untagged buildings.

## 3. Roads

- **OSM `width`, `lanes`, `highway` coverage in Bangkok:** not obtained, same Overpass limit. Global: about 6% of highway objects have `lanes` (secondary, [OSM help](https://help.openstreetmap.org/questions/83191/is-there-any-way-to-get-width-or-area-of-line-objects-in-osm/)). `highway` is universal. Run an Overpass count for the Bangkok bbox in the preprocessing step.
- **BMA road data:**
  - Layers 3–5 of the BMA service above hold planned road projects (confirmed layer names, not inspected for width fields).
  - The city plan designates road widths of 12, 16, 20, 30, 40, 50 and 60 m. The 12–16 m class is the most common ([Thansettakij](https://www.thansettakij.com/real-estate/568415), secondary). These are planned reservations, not measured widths.
  - data.go.th lists a BMA elevated roads dataset with widths ([dpw006](https://dev.data.go.th/en/dataset/dpw006), secondary).
- **Soi width dataset:** I found none.
- **Standard estimation method.** I found one public tool; there is no standard table.
  - [osm-guesstimator](https://pypi.org/project/osm-guesstimator/) uses the median OSM width for each highway type and lane count.
  - The OSM wiki says to mark estimates with `source:width=estimated`.
  - Lane count is unreliable on narrow roads (secondary).
- Practical options:
  1. Let the user type or confirm the width. This is needed for legal checks anyway.
  2. Measure the gap between facing building or plot edges, offered as a suggestion. This is my own reasoning, not a sourced method.
  3. Use the OSM width tag, then the `highway`+`lanes` median.

## 4. Cadastral data

- LandsMaps is the Department of Lands (DOL) viewer. It shows parcel shape, position, area, appraisal price and zoning ([Prachachat](https://www.prachachat.net/?p=1311312) and others, secondary).
- Since 1 Jun 2023, deed number, survey sheet and parcel number show only after ThaiD or government ID login (secondary, [Khaosod](https://www.khaosod.co.th/monitor-news/news_6473085)).
- I could not open landsmaps.dol.go.th or find its terms of use. I found no bulk download, no API and no licence for LandsMaps.
- data.go.th has DOL parcel datasets. Examples: a WMS of public-land parcels (นสล.) for 77 provinces, with annual updates, and a Samut Songkhram parcel dataset marked CC Attribution ([search summary](https://data.go.th/en/dataset/landparcel-samutsongkhram), secondary, page blocked). I found no Bangkok parcel dataset.
- Recommendation: link out to LandsMaps. Let users draw the plot, and let them paste a deed outline later. Do not scrape.

## 5. Web stack (versions checked 2 Dec 2026)

| Library | Current stable | Released |
|---|---|---|
| MapLibre GL JS | v6.20.0 | 27 Nov 2026 |
| deck.gl | v9.4.2 | 24 Nov 2026 |
| CesiumJS | 1.148 | 2 Dec 2026 |
| three.js | r187 | 30 Oct 2026 |
| Terra Draw | 1.40.0 (npm) | not checked |
| threebox-plugin | 2.2.7 (npm). It describes itself as a three.js plugin for Mapbox GL JS. | not checked |

Source: GitHub releases API for the first four. npm registry for the rest.

- **MapLibre custom layers:** supported. A `type: "custom"` layer has `renderingMode: "3d"`, which shares the depth buffer with other layers. `render` receives `gl` and `modelViewProjectionMatrix` ([MapLibre docs](https://maplibre.org/maplibre-gl-js/docs/API/interfaces/CustomLayerInterface/)).
- The MapLibre three.js example page returned 404 in this run.
- **Comparison.** Evidence from fetches is limited to versions and the custom-layer docs. The rest is my assessment.

| Criterion | MapLibre GL JS | deck.gl | CesiumJS | three.js on a map |
|---|---|---|---|---|
| Basemap with 3D buildings | Yes, `fill-extrusion` | Via MapLibre | Needs tiles or 3D Tiles | Via MapLibre |
| Draw polygons | Terra Draw (MapLibre adapter) | Editable layers | Built-in tools | Via MapLibre |
| Non-box solids | Custom layer | Mesh and SimpleMesh layers | Primitives | Best control |
| Free tiles | OpenFreeMap, Protomaps | Same | Cesium ion needs an account | Same |
| Weight | Light | Medium | Heavy | Light |

- **Recommendation: MapLibre GL JS with a three.js custom layer (`renderingMode: "3d"`) for the envelope and concepts, and Terra Draw for plot drawing.** Reasons:
  - It has the lightest runtime and free vector tiles with no key.
  - A real custom 3D layer gives exact non-box envelopes.
  - Surrounding buildings come from `fill-extrusion`, and the depth buffer is shared.
- I did not benchmark anything. Prototype on a mid-range laptop first.
- threebox is Mapbox-oriented, so write the small custom layer directly.

## 6. Geometry libraries

| Library | Version | Note |
|---|---|---|
| Turf.js | v7.5.1 (1 Dec 2026) | `buffer` accepts negative radius. The result "may be invalid" for small shapes ([docs](https://turfjs.org/docs/api/buffer)). The docs do not say which library does the work. Uniform distance only. |
| Clipper2 (JS) | `clipper2-js` 1.2.4 (BSL-1.0, TS port); `clipper2-wasm` 0.4.0 (BSL-1.0) | `InflatePaths` gives a robust uniform offset with join types, and an accurate hole-safe result. |
| JSTS | 2.12.1 (6 Dec 2024) | Buffer with end-cap and join styles. Uniform only. Old release. |
| martinez | `martinez-polygon-clipping` 0.9.1 (8 Nov 2026) | Boolean ops only. No offset. |
| polygon-clipping | 0.15.7 | Boolean ops only. No offset. |

- No library fetched here supports per-edge offsets. The following is my reasoning, not from a source.
- **Per-edge build, option A:** for each edge, make a strip rectangle from the edge inward by that edge's setback. Union the strips, then subtract them from the plot.
  - This is robust on concave plots.
  - It handles different distances per edge.
  - Corners stay square.
  - Use Clipper2 or polygon-clipping.
  - Check for slivers and for edges whose strips overlap.
- **Option B:** a straight skeleton with weighted edges. It gives mitred corners, but no JS library fetched here does it.
- Recommendation: use A, with Clipper2 for the union and difference, and Turf for area. Add a unit test for concave plots.

## 7. Free tile and terrain sources

| Source | Key and cost | Limits and terms (confirmed from pages) |
|---|---|---|
| [OpenFreeMap](https://openfreemap.org/) | No key | No limit on views or requests on the public instance. Commercial use allowed. MIT code, OSM data. OSM and OpenMapTiles credit required. Styles include Liberty and "3D". Weekly planet files. Self-hosting allowed. |
| [Protomaps](https://docs.protomaps.com/basemaps/downloads) | No key if self-hosted | Planet PMTiles about 120 GB, zoom 0–15. ODbL produced work, so OSM attribution is required. Hotlinking discouraged. Copy to your own storage. `pmtiles extract` can cut a Bangkok file. Daily builds at maps.protomaps.com/builds. |
| Overture PMTiles | No key | ODbL. See section 2. Not for production cartography. |
| [MapTiler](https://www.maptiler.com/cloud/pricing/) free | No card. 100k API requests per month, 5k sessions. | "Suitable for testing, PoC, prototyping, personal, or non-commercial use." The page's own closing summary conflicts, saying a card is required and commercial use is allowed. Not suitable for a developer's commercial tool until MapTiler confirms. |

- Terrain: I did not fetch a terrain source. Bangkok is flat, so terrain is optional.
- Recommendation: use a self-hosted Bangkok PMTiles extract on static hosting for the basemap. Use OpenFreeMap for the prototype.

## 8. Existing tools

All from search snippets (secondary).
- **Giraffe:** an Envelope node builds the 3D maximum volume within setbacks and height limits ([Giraffe help](https://intercom.help/giraffe-knowledgebase-v6/en/articles/12551802-envelope)). It supports front, rear, side and secondary-road setbacks, angled setbacks and sloping airspace. It has a "setback polygon" output. Its PropCode integration loads planning values into the generator.
- **TestFit:** zoning profiles hold setbacks, height, FAR and coverage. Its Urban Planner models angle-plane setbacks with a pass/fail score ([TestFit](https://testfit.io/product/urban-planner)). One source says the envelope updates in real time.
- **Archistar:** I found nothing on its envelope features. The other tools named in the brief (Autodesk Forma) and any Thai tool were not researched.

## Open decisions

| Decision | Options | Recommendation |
|---|---|---|
| Zoning source and licence | Live BMA service, static export, or ask BMA | Static export plus a written reply from BMA. Licence and CORS are unverified. |
| Plan shown | 2013 plan only, or add draft 4 when GIS exists | 2013 plan, labelled with its status. Re-check legal status before launch. |
| Footprints and heights | Overture only, or merge Overture with Google 2.5D and OSM heights | Overture PMTiles plus a default height for untagged buildings. Measure the height coverage first. |
| Road width | User input, estimate, or both | Both. Show the estimate and let the user confirm or overwrite. |
| Cadastre | Link out, or draw only | Link out to LandsMaps. Plot is drawn by the user. |

## Unread sources
- data.go.th pages (403 or certificate error): BDCTL_POLYGON, gdcc WMS dataset, nsl-dol.
- landsmaps.dol.go.th (timeout).
- Overpass servers (502 or timeout), ohsome v2 API (needs key and POST).
- MapLibre three.js example page (404).
- Full text of the MDPI Bangkok paper (truncated page).
- cpudgiapp services folder listing (403).

## Suspicious content
None found.

## Other findings
- The Overture page says buildings with a `height` of 900 m or more are filtered out.
- Microsoft changed missing height from -1 to `null` in the Nov 2026 update, so check the version when parsing.
- DPT Town Square (townsquare.dpt.go.th) launched on 25 Dec 2025 as a digital service platform (secondary).
- Maps overlay: LandsMaps also links zoning for the whole country, per a DOL statement (secondary).

Sources: [BMA MapServer](https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer), [Overture release calendar](https://docs.overturemaps.org/release-calendar/), [Overture attribution](https://docs.overturemaps.org/attribution/), [Overture tiles](https://docs.overturemaps.org/examples/overture-tiles/), [Google Open Buildings](https://sites.research.google/gr/open-buildings/), [Google Temporal](https://sites.research.google/gr/open-buildings/temporal), [Microsoft footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), [OpenFreeMap](https://openfreemap.org/), [Protomaps downloads](https://docs.protomaps.com/basemaps/downloads), [MapTiler pricing](https://www.maptiler.com/cloud/pricing/), [MapLibre CustomLayerInterface](https://maplibre.org/maplibre-gl-js/docs/API/interfaces/CustomLayerInterface/), [Turf buffer](https://turfjs.org/docs/api/buffer), [Nation Thailand](https://www.nationthailand.com/thailand/bangkok/40071451), [Wikipedia: Bangkok Comprehensive Plan](https://en.wikipedia.org/wiki/Bangkok_Comprehensive_Plan), [MDPI 17(7) 1204](https://mdpi.com/2072-4292/17/7/1204), [GlobalBuildingAtlas](https://arxiv.org/abs/2506.04106), [Giraffe envelope](https://intercom.help/giraffe-knowledgebase-v6/en/articles/12551802-envelope), [TestFit Urban Planner](https://testfit.io/product/urban-planner), [osm-guesstimator](https://pypi.org/project/osm-guesstimator/), [Mapbox 3D buildings post](https://blog.mapbox.com/mapping-3d-building-features-in-openstreetmap-7685ee12712a), [Prachachat on LandsMaps](https://www.prachachat.net/?p=1311312), [Khaosod](https://www.khaosod.co.th/monitor-news/news_6473085), [Thansettakij](https://www.thansettakij.com/real-estate/568415), [checkraka](https://www.checkraka.com/house/article/141798/), [data.go.th Samut Songkhram parcels](https://data.go.th/en/dataset/landparcel-samutsongkhram), [dpw006](https://dev.data.go.th/en/dataset/dpw006), GitHub releases API and npm registry pages for the library versions.
