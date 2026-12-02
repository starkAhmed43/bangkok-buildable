"""Write road_calibration.md: width estimates for named roads, plus width coverage per area."""

import sys
from pathlib import Path

import geopandas as gpd
from shapely.geometry import box

sys.path.insert(0, str(Path(__file__).parent))
import common as c  # noqa: E402

NAMES = [
    "Sukhumvit Road",
    "Rama IV Road",
    "Phetchaburi Road",
    "Ratchadaphisek Road",
    "Asok Montri Road",
    "Phloen Chit Road",
    "Witthayu Road",
    "Ratchadamri Road",
    "Phahon Yothin Road",
    "Rama IX Road",
    "Sathon Tai Road",
    "Asok-Din Daeng Road",
    "Soi Sukhumvit 11",
    "Soi Sukhumvit 21",
    "Soi Sukhumvit 24",
    "Soi Sukhumvit 4",
    "Soi Thong Lo 10",
    "Soi Ekkamai 10",
    "Soi Ratchadaphisek 7",
    "Soi Phetchaburi 5",
    "Soi Sathon 12",
    "Soi Phahon Yothin 12",
]


def tags(g: gpd.GeoDataFrame) -> str:
    parts = [f"hw={'/'.join(sorted(g['hw'].unique()))}"]
    if g["ln"].notna().any():
        parts.append("lanes=" + "/".join(str(int(v)) for v in sorted(g["ln"].dropna().unique())))
    if g["w"].notna().any():
        parts.append("width=" + "/".join(f"{v:g}" for v in sorted(g["w"].dropna().unique())))
    if (g["ow"] == 1).any():
        parts.append(f"oneway on {int((g['ow'] == 1).sum())}/{len(g)}")
    return ", ".join(parts)


def main() -> None:
    roads = gpd.read_file(c.CACHE / "roads-width.gpkg")  # written by cells.py
    lines = [
        "# Road width calibration",
        "",
        "All numbers are unverified estimates from OSM tags, the class table in README.md and the",
        "gap between buildings (gap_p25, an upper bound on the right-of-way). Check on site.",
        "",
        "| Road (name:en) | Ways | OSM tags used | Median w before gap (m) | Median gap_p25 (m) "
        "| Median w (m) | Range (m) | ws 0/1/2/3 | Paired (dc) | Capped | Flagged (wf) |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for name in NAMES:
        g = roads[roads["ne"] == name]
        if g.empty:
            continue
        gap = f"{g['gp'].median():.1f}" if g["gp"].notna().any() else "-"
        ws = "/".join(str(int((g["ws"] == k).sum())) for k in range(4))
        lines.append(
            f"| {name} | {len(g)} | {tags(g)} | {g['w0'].median():.1f} "
            f"| {gap} | {g['we'].median():.1f} | {g['we'].min():.1f}-{g['we'].max():.1f} "
            f"| {ws} | {int(g['dc'].notna().sum())} | {int((g['ws'] == 3).sum())} "
            f"| {int(g['wf'].notna().sum())} |"
        )
    lines += [
        "",
        "## Coverage per area",
        "",
        "| Area | Roads | % ws0 | % ws1 | % ws2 | % ws3 | % dc | % with gap | % wf |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for area, b in c.areas():
        g = roads[roads.intersects(box(*b))]
        pct = [100 * (g["ws"] == k).mean() for k in range(4)] + [
            100 * g[col].notna().mean() for col in ("dc", "gp", "wf")
        ]
        lines.append(f"| {area} | {len(g)} | " + " | ".join(f"{p:.1f}" for p in pct) + " |")
    (Path(__file__).parent / "road_calibration.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
