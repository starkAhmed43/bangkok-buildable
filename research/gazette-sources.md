# Gazette PDFs via the Internet Archive (2 Dec 2026)

Direct ratchakitcha.soc.go.th returns 403. CDX queries used `filter=statuscode:200`.

| Target | CDX result | Outcome |
|---|---|---|
| mr69-2564-gazette.pdf | 2+ captures (www and bare host); first 20210615063935 | Downloaded from `https://web.archive.org/web/20210615063935id_/http://www.ratchakitcha.soc.go.th/DATA/PDF/2564/A/038/T_0009.PDF`. 9 pages, PDF 1.4, embedded Thai fonts (text layer). |
| bma-ord-sukhumvit77.pdf | none (www, bare, any status) for `2535/A/065/7.PDF` | Not available. |
| bma-ord-sukhumvit63.pdf | none for `2540/D/090/27.PDF` | Not available. |
| bma-ord-ratchada-sukhumvit.pdf | none for `2530/A/147/4.PDF` | Not available. |

## Prefix searches (matchType=prefix, collapse=urlkey, limit=200)

- `2543/A/075/` (MR 55): no captures. Nothing downloaded.
- `2544/E/075/`: no captures (one query hit an IA "Temporarily Offline" page; the retry returned empty).
- `2544/D/075/`: one capture, `.../2544/D/075/2.PDF` (20220418105551, 22778 bytes). Too small for the 81-page bylaw (pp. 18-98); page number not verified, not downloaded. `bma-bylaw-2544.pdf` not fetched.
- `2556/A/041/`: one capture, `.../2556/A/041/1.PDF` (20211229144443, 53210096 bytes). Listed only.

PDF content was not read. Only `file`, `pdfinfo`, `pdffonts`, `sha256sum` were used.

## Batch 4 (ASA)

| name | URL | outcome |
|---|---|---|
| bma-bylaw-2544-asa.pdf | https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf | OK, 34 pages, 318295 bytes |
| bma-bylaw-2544-bma.pdf | https://webportal.bangkok.go.th/public/user_files_editor/75/basic_info/Laws/03_Yota/Legis_Building_2544.pdf | FAILED, HTTP 403 on https and http, nothing saved |
| bma-bylaw-2563-02-asa.pdf | https://download.asa.or.th/03media/04law/cba/bb/bb63(02).pdf | OK, 2 pages, 99769 bytes |
| mr33-consolidated-upd69-asa.pdf | https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf | OK, 14 pages, 192696 bytes |
| mr55-consolidated-upd68-asa.pdf | https://download.asa.or.th/03media/04law/cba/mr/mr43-55-upd68(bm).pdf | OK, 12 pages, 182925 bytes |
