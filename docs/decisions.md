# Decisions

One entry per judgement call. Newest last. Format: decision, reason, source.

1. **Zone ย.10.** Highest-density residential zone, central Bangkok (Sukhumvit), FAR 8 binds, condos common. Source: Plan ข้อ 7(3)(ค), 17.
2. **2013 plan, not the draft 4th revision.** The draft finished public posting on 9 Nov 2026 but is not gazetted; a plan applies only once gazetted. Source: Town Planning Act 2562 s.33 (secondary).
3. **2013 plan still in force despite its 5-year term (ข้อ 1).** Act 2562 s.111 keeps old comprehensive-plan regulations in force until replaced. Source: LawPlayer mirror (secondary); official text not reached.
4. **Gazette over BMA map data.** BMA layer shows a ย.9 sub-zone with FAR 6 / OSR 5 that the gazette does not support, and ย.1 links to the พ.5 text. Source: Plan ข้อ 15–17; research/bma-zoning-service.md.
5. **Bonus "ร้อยละ 20" read as 20% of base FAR.** The alternative (+20 FAR points) is implausible. Shown separately from base FAR. Source: Plan ข้อ 57.
6. **Three open-space tests, strictest wins.** MR 33 and the bylaw use plot area; MR 55 uses largest floor; plan OSR uses total floor area. No text says one replaces another. Source: research/mr33-mr55-consolidated.md, research/bma-bylaw-2544.md.
7. **6 m high-rise clearance from MR 33 ข้อ 4.** MR 55 ข้อ 50 stops below 23 m; MR 33 ข้อ 4 covers 23 m+ and 10,000 m²+. Source: research/mr33-mr55-consolidated.md.
8. **Extra-large threshold uses total floor area of all storeys.** MR 33 adds "or any one storey"; the Act and bylaw say all storeys. Follow the Act until MR 33's gazette text is checked. Source: research/bca-mr33-reader.md.
9. **Road width means right-of-way (เขตทาง).** Bylaw ข้อ 5(4) defines it plot line to plot line; setbacks for roads ≥ 10 m are measured from the road boundary. Source: research/bma-bylaw-2544.md.
10. **Bangkok bylaw copy is the 2544 original.** ASA copy shows no amendments; later amendments unconfirmed. Source: research/bma-bylaw-2544.md.
11. **Engine works for any zone; only ย.10 is verified.** Other zones appear as a labelled preview only if time allows. Source: planning session, 2 Dec 2026 (user choice).
12. **Stack: React, Vite, TypeScript.** MapLibre GL draws the map, with a three.js custom layer. Nearby buildings are mirrored into three.js so they cast shadows. Source: planning session, 2 Dec 2026 (user choice).
13. **Host on GitHub Pages.** The repo is public and GitHub Actions deploys it. Source: planning session, 2 Dec 2026 (user choice).
14. **Data is static and preprocessed in Python.** Live calls are only for basemap tiles (OpenFreeMap) and optional search or imagery. Source: planning session, 2 Dec 2026 (user choice).
15. **Building heights come from Overture footprints and heights.** Measure height coverage first. If coverage is poor, fill gaps from Google Open Buildings 2.5D Temporal (90th percentile per footprint), then class defaults. Label every estimated height. Source: planning session, 2 Dec 2026 (user choice).
16. **Coverage: zoning polygons for the whole city.** Buildings and roads cover the 13 ย.10 areas plus 1 km, one file per area, no tiling. Source: planning session, 2 Dec 2026 (user choice).
17. **Road width: OSM width tag, else lanes x lane width plus footpaths and median, else class default.** Pair dual carriageways and calibrate on about 20 roads. Flag widths near the 6/10/12/16/18/20/30 m thresholds. The user can edit the width and measure it on the map. Source: planning session, 2 Dec 2026 (user choice).
18. **Plot input: draw and edit with Terra Draw.** Offer 3 sample plots. Show area in m² and in rai-ngan-wah. Source: planning session, 2 Dec 2026 (user choice).
19. **Road edges: detect frontage edges automatically.** The user can adjust them. Multiple roads and corner plots work. Source: planning session, 2 Dec 2026 (user choice).
20. **Mixed use is podium + tower, with a flexible podium use.** Parking sits in the podium or in a basement, as a design variable. Unit and floor dimensions are labelled assumptions. Source: research/podium-tower.md.
21. **Envelope: per-floor Clipper2 slices.** Each rule also gets a see-through plane. Source: planning session, 2 Dec 2026 (user choice).
22. **Designs: 3 parametric types per building type.** A small deterministic search fits each one, and sliders adjust it. Source: planning session, 2 Dec 2026 (user choice).
23. **Design detail: floor lines, colours by use, core at 12-18% of floor area.** Clicking a floor shows its area. Source: planning session, 2 Dec 2026 (user choice).
24. **Checklist rows show value, limit and margin.** The failing part is highlighted in 3D. Each row cites the Thai clause. Source: planning session, 2 Dec 2026 (user choice).
25. **Assumptions panel is editable and collapsed by default.** Each value is tagged law, listings or assumed. Source: planning session, 2 Dec 2026 (user choice).
26. **A binding-constraint card names the rule that limits the design.** It shows 2-3 automatic what-ifs with an Apply button. Source: planning session, 2 Dec 2026 (user choice).
27. **The FAR bonus panel updates live, capped at 20% of base FAR.** The station parking bonus shows only near listed stations. Source: planning session, 2 Dec 2026 (user choice).
28. **Rail: platform edges from OSM.** Operating lines show by default. A toggle adds lines under construction. A 500 m ring shows the distance. Source: planning session, 2 Dec 2026 (user choice).
29. **Shadows: date and time slider, presets and play-a-day.** The sun-hours map moves to the stretch list. Source: planning session, 2 Dec 2026 (user choice).
30. **Language: English UI.** Main legal terms appear in English and Thai. Citations quote the Thai clause with a translation. Source: planning session, 2 Dec 2026 (user choice).
31. **Layout: full-height map with a tabbed right panel.** Tabs are Site, Rules, Envelope and Designs. Source: planning session, 2 Dec 2026 (user choice).
32. **Theme: light only.** Source: planning session, 2 Dec 2026 (user choice).
33. **Phones: the panel becomes a bottom sheet.** Viewing works. Drawing is tuned for desktop. Source: planning session, 2 Dec 2026 (user choice).
34. **Three sample plots.** A Sukhumvit corner near BTS (bonus and station rules), a narrow-soi plot (road width and height plane bind), and an odd-shaped plot in a northern ย.10 area. Trace them from the map, not from title deeds. Source: planning session, 2 Dec 2026 (user choice).
35. **Testing: Vitest, Playwright and golden outputs.** Vitest has a hand-worked example per rule clause. Golden outputs cover the 3 sample plots. A Playwright smoke test runs on the built site. CI runs all of them before deploy. Source: planning session, 2 Dec 2026 (user choice).
36. **The engine runs in a Web Worker from the start.** It stays pure TypeScript so tests call it directly. Stale results are dropped. Source: planning session, 2 Dec 2026 (user choice).
37. **Build in vertical slices, each deployed end to end.** Slice 1 (draw, zone lookup, FAR/OSR checks, basic envelope, deploy) by Thu 3 Dec 06:00 IST. Slice 2 (setbacks, height plane, road auto-detect, rules tab with citations) by 14:00 IST. Slice 3 (3 designs, checklists, binding card, shadows, bonus panel) by 23:00 IST. Source: planning session, 2 Dec 2026 (user choice).
38. **Feature freeze Thu 3 Dec 23:00 IST.** After it, fix bugs only. The rest of the time goes to the write-up, transcripts and submission. Source: planning session, 2 Dec 2026 (user choice).
39. **Stretch order: shareable URL first.** The URL hash holds plot, road, type and sliders. Source: planning session, 2 Dec 2026 (user choice).
40. **Name: Bangkok Buildable.** Source: planning session, 2 Dec 2026 (user choice).
41. **Overnight build is local only.** Slices are committed locally and not pushed until the user reviews them on 3 Dec. Local checks use vite preview and Playwright instead of Pages. Source: planning session, 2 Dec 2026 (user choice).
42. **Processed data is committed, sized for slow connections.** First load under 1.5 MB gzipped. Per-plot data under 1 MB gzipped, from 500 m grid cells with short property names. Source: planning session, 2 Dec 2026 (user choice).
43. **Pre-commit hooks run Ruff, Biome and a type check.** Tests run in CI. Source: planning session, 2 Dec 2026 (user choice).

## Overnight decisions, needs review

Made on the night of 2-3 Dec without the user. Each picks the safer option. Review on 3 Dec.

O1. **A hotel counts as non-residential for open space (10% of plot).** MR 33 ข้อ 6 splits residential (30%) and other buildings (10%). A hotel is not a dwelling. Source: research/mr33-mr55-consolidated.md.
O2. **The FAR block's top floor may be partial.** Checks count usable floor area up to the FAR limit. The envelope shows whole floors. Source: slice 1 engine design.
O3. **Zones with FAR 0 show "no building rights" instead of an envelope.** This covers ขาว, ทหาร and ส. Source: BMA zoning data, FAR 0 in these zones.
O4. **BMA data errors are not corrected yet.** These are the ย.9 FAR 6 / OSR 5 polygon and the ย.1 law link. They affect only the non-ย.10 preview. Decision 4 still holds. Source: research/bma-zoning-service.md.
O5. **The `?test` URL flag exposes a plot-setting hook for end-to-end tests on the built site.** It changes nothing unless used. Source: slice 1 test setup.
O6. **Zone lookup uses a point inside the plot.** A plot that crosses zones uses the zone at that point and shows a warning. Source: slice 1 review.
O7. **Estimated heights and road widths are the norm.** Overture heights cover under 3% of buildings. OSM road widths cover under 1% of roads. Every estimate is labelled. Source: scripts/data output, 2 Dec 2026.
