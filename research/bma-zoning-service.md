# BMA zoning service: checks by the primary agent (2 Dec 2026)

Service: https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer/1
Layer: แผนผังข้อกำหนดการใช้ประโยชน์ที่ดิน (land-use zoning, 2013 plan)

- Live. Fields: LUP_USE, LUP_ZONE, LUP_SUBZON, LUP_FAR, LUP_OSR, LUP_F_SETB, LUP_S_SETB, LUP_R_SETB, LUP_MIN_LO, LUP_MAX_HE, LUP_COLOUR, LUP_DEST, LAW_URL, TABLE_URL.
- CORS: echoes any Origin with Access-Control-Allow-Origin, so browser queries work.
- Shows the 2013 plan: zones ย.1–ย.10, no ย.11 (the draft 4th revision adds ย.11+).
- One zone code can have several FAR/OSR values (sub-zones): ย.9 = 6/5.0 and 7/4.5; พ.3 = 7/4.5 and 8/4.0. Read values per polygon.
- ย.10: FAR 8, OSR 4.0 (%), 13 polygons.
- Data error: ย.1 has the same LAW_URL as พ.5.

| Zone | FAR | OSR % |
|---|---|---|
| ย.1 | 1 | 40 |
| ย.2 | 1.5 | 20 |
| ย.3 | 2.5 | 12.5 |
| ย.4 | 3 | 10 |
| ย.5 | 4 | 7.5 |
| ย.6 | 4.5 | 6.5 |
| ย.7 | 5 | 6 |
| ย.8 | 6 | 5 |
| ย.9 | 6 / 7 | 5 / 4.5 |
| ย.10 | 8 | 4 |
| พ.1 | 5 | 6 |
| พ.2 | 6 | 5 |
| พ.3 | 7 / 8 | 4.5 / 4 |
| พ.4 | 8 | 4 |
| พ.5 | 10 | 3 |

ย.10 legal text (LAW_URL): https://drive.google.com/file/d/18fi25DtOw0jSB4JhfAClQVLF3kRzA9eP/view
Use table (TABLE_URL, all zones): https://drive.google.com/file/d/1dyrwnPD7xkb5HqJSX4K2PHTDN5LTokYp/view
