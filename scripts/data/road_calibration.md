# Road width calibration

All numbers are unverified estimates from OSM tags, the class table in README.md and the
gap between buildings (gap_p25, an upper bound on the right-of-way). Check on site.

| Road (name:en) | Ways | OSM tags used | Median w before gap (m) | Median gap_p25 (m) | Median w (m) | Range (m) | ws 0/1/2/3 | Paired (dc) | Capped | Flagged (wf) |
|---|---|---|---|---|---|---|---|---|---|---|
| Sukhumvit Road | 75 | hw=primary/primary_link, lanes=3/4/5, oneway on 71/75 | 26.1 | 34.2 | 26.1 | 8.0-32.9 | 0/69/6/0 | 69 | 0 | 0 |
| Rama IV Road | 155 | hw=primary, lanes=1/2/3/4/5, oneway on 155/155 | 25.9 | 38.9 | 25.9 | 14.7-39.8 | 0/139/16/0 | 154 | 0 | 1 |
| Phetchaburi Road | 105 | hw=primary, lanes=1/2/3/4/6/7, oneway on 72/105 | 26.8 | 38.5 | 26.8 | 12.5-40.0 | 0/36/69/0 | 69 | 0 | 2 |
| Ratchadaphisek Road | 60 | hw=primary/secondary, lanes=2/3/4/5, oneway on 60/60 | 28.2 | 55.7 | 28.2 | 9.0-38.9 | 0/39/21/0 | 54 | 0 | 1 |
| Asok Montri Road | 26 | hw=primary, lanes=2/3/4/6, oneway on 26/26 | 23.9 | 32.9 | 23.9 | 9.5-34.3 | 0/23/0/3 | 25 | 3 | 0 |
| Phloen Chit Road | 10 | hw=primary, lanes=3, oneway on 4/10 | 15.8 | - | 15.8 | 12.8-21.3 | 0/10/0/0 | 1 | 0 | 0 |
| Witthayu Road | 33 | hw=secondary/tertiary, lanes=2/4/5/6, oneway on 26/33 | 20.1 | 26.0 | 20.1 | 15.0-31.1 | 0/12/21/0 | 23 | 0 | 0 |
| Ratchadamri Road | 38 | hw=secondary, lanes=3/4/5/7, oneway on 38/38 | 27.8 | 52.8 | 27.8 | 10.0-35.2 | 0/24/14/0 | 37 | 0 | 0 |
| Phahon Yothin Road | 48 | hw=primary/primary_link/secondary_link, lanes=3/4, oneway on 47/48 | 28.6 | 34.7 | 28.6 | 8.0-42.0 | 0/17/29/2 | 45 | 2 | 0 |
| Rama IX Road | 50 | hw=primary/secondary, lanes=2/3/4, oneway on 50/50 | 24.7 | - | 24.7 | 10.0-39.1 | 0/31/19/0 | 47 | 0 | 0 |
| Sathon Tai Road | 17 | hw=primary, lanes=4, oneway on 17/17 | 16.0 | 14.5 | 16.0 | 14.5-36.0 | 0/12/4/1 | 5 | 1 | 0 |
| Asok-Din Daeng Road | 43 | hw=primary, lanes=2/3/4/5, oneway on 43/43 | 26.9 | 41.2 | 26.9 | 9.5-33.2 | 0/39/4/0 | 42 | 0 | 0 |
| Soi Sukhumvit 11 | 3 | hw=residential, lanes=2 | 8.5 | 14.9 | 8.5 | 8.5-8.5 | 0/3/0/0 | 0 | 0 | 0 |
| Soi Sukhumvit 24 | 1 | hw=tertiary | 14.0 | 17.9 | 14.0 | 14.0-14.0 | 0/0/1/0 | 0 | 0 | 0 |
| Soi Sukhumvit 4 | 6 | hw=residential, lanes=2, oneway on 2/6 | 8.0 | 11.8 | 8.0 | 8.0-8.5 | 0/1/5/0 | 0 | 0 | 0 |
| Soi Thong Lo 10 | 1 | hw=tertiary | 14.0 | 27.9 | 14.0 | 14.0-14.0 | 0/0/1/0 | 0 | 0 | 0 |
| Soi Ekkamai 10 | 3 | hw=residential | 8.0 | 20.8 | 8.0 | 8.0-8.0 | 0/0/3/0 | 0 | 0 | 2 |
| Soi Phetchaburi 5 | 2 | hw=residential, oneway on 1/2 | 8.0 | 11.0 | 7.8 | 7.5-8.0 | 0/0/1/1 | 0 | 1 | 0 |
| Soi Sathon 12 | 1 | hw=residential, lanes=2, width=3 | 3.0 | 24.4 | 3.0 | 3.0-3.0 | 1/0/0/0 | 0 | 0 | 1 |
| Soi Phahon Yothin 12 | 1 | hw=residential | 8.0 | 20.2 | 8.0 | 8.0-8.0 | 0/0/1/0 | 0 | 0 | 1 |

## Coverage per area

| Area | Roads | % ws0 | % ws1 | % ws2 | % ws3 | % dc | % with gap | % wf |
|---|---|---|---|---|---|---|---|---|
| 1 | 1443 | 3.7 | 4.9 | 72.3 | 19.1 | 3.5 | 61.3 | 6.5 |
| 2 | 4674 | 3.6 | 6.6 | 74.5 | 15.3 | 4.1 | 50.5 | 4.2 |
| 3 | 1736 | 0.1 | 12.8 | 77.6 | 9.6 | 11.4 | 46.4 | 2.6 |
| 4 | 2091 | 4.8 | 6.3 | 78.0 | 11.0 | 2.8 | 44.0 | 3.9 |
| 5 | 4138 | 3.5 | 11.1 | 75.0 | 10.4 | 8.1 | 41.2 | 3.4 |
| 6 | 5949 | 0.0 | 6.6 | 83.7 | 9.7 | 6.7 | 42.7 | 2.8 |
| 7 | 3309 | 0.5 | 12.5 | 79.7 | 7.3 | 9.3 | 33.4 | 2.0 |
| 8 | 1456 | 0.0 | 6.6 | 86.0 | 7.4 | 9.5 | 37.7 | 3.1 |
| 9 | 2454 | 0.0 | 11.2 | 81.2 | 7.6 | 7.5 | 37.4 | 2.1 |
| 10 | 3710 | 0.1 | 11.7 | 80.1 | 8.0 | 9.0 | 48.9 | 5.8 |
| 11 | 4585 | 0.1 | 12.0 | 80.8 | 7.1 | 10.3 | 46.5 | 5.9 |
| 12 | 2166 | 0.1 | 8.4 | 84.1 | 7.3 | 4.9 | 55.8 | 7.3 |
| 13 | 3233 | 0.2 | 7.2 | 85.7 | 7.0 | 4.9 | 56.4 | 8.0 |
