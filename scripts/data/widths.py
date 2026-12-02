"""Estimate road right-of-way width (m) from OSM tags, dual carriageways and building gaps."""

import math

import numpy as np
import pandas as pd
import shapely
from shapely.geometry import LineString

LANE_M = 3.25
# Assumed values for Thai practice, not measured. Total right-of-way for a two-way road.
# hw: (class default m, footpaths and shoulders m when lanes are known)
CLASS_M = {
    "motorway": (24, 4),
    "trunk": (30, 6),
    "primary": (30, 6),
    "secondary": (20, 5),
    "tertiary": (14, 4),
    "unclassified": (10, 2),
    "residential": (8, 2),
    "service": (6, 0),
    "motorway_link": (8, 2),
    "trunk_link": (8, 2),
    "primary_link": (8, 2),
    "secondary_link": (7, 2),
    "tertiary_link": (6, 2),
}
OTHER_M = (8, 2)
# One-way ways of these classes are usually one carriageway of a divided road: use half.
HALF = {"motorway", "trunk", "primary", "secondary", "tertiary"}
PAIR_GAP_M = (8, 40)
PAIR_ANGLE_DEG = 20
STEP_M = 10


def own_width(hw, ln, oneway, tag_w) -> tuple[float, int]:
    """(width m, source) for one way: 0 = OSM width tag, 1 = lanes, 2 = class default."""
    if tag_w and tag_w > 0:
        return float(tag_w), 0
    default, extra = CLASS_M.get(hw, OTHER_M)
    half = 0.5 if oneway and hw in HALF else 1.0
    if ln and ln > 0:
        return ln * LANE_M + extra * half, 1
    return default * half, 2


def _bearing(line: LineString, d: float) -> float:
    a, b = line.interpolate(max(d - 2, 0)), line.interpolate(min(d + 2, line.length))
    return math.atan2(b.y - a.y, b.x - a.x)


def pair_gap(a: LineString, b: LineString) -> float | None:
    """Median centreline distance if a and b run side by side and parallel, else None."""
    ds = np.arange(0, a.length, STEP_M) if a.length > STEP_M else np.array([a.length / 2])
    pts = shapely.points([a.interpolate(d).coords[0] for d in ds])
    dist = shapely.distance(pts, b)
    near = dist <= PAIR_GAP_M[1]
    if near.sum() < max(1, len(ds) / 2):
        return None
    angles = []
    for d, p in zip(ds[near], pts[near]):
        diff = abs(_bearing(a, d) - _bearing(b, b.project(p))) % math.pi
        angles.append(min(diff, math.pi - diff))
    gap = float(np.median(dist[near]))
    ok = math.degrees(float(np.median(angles))) < PAIR_ANGLE_DEG
    return gap if ok and PAIR_GAP_M[0] <= gap <= PAIR_GAP_M[1] else None


def estimate(roads: pd.DataFrame, geoms: list[LineString]) -> pd.DataFrame:
    """Columns w, ws, dc, pair (row of the dual carriageway partner) for each road.

    `geoms` are in metres and align with `roads` rows.

    `roads` needs hw, w (OSM tag), ln, ow, n, ref.
    """
    own = [own_width(r.hw, r.ln, bool(r.ow == 1), r.w) for r in roads.itertuples(index=False)]
    w = np.array([o[0] for o in own])
    out = pd.DataFrame(
        {"w": w, "ws": [o[1] for o in own], "dc": np.nan, "pair": np.nan}, index=roads.index
    )
    key = roads["n"].fillna(roads["ref"])
    idx = np.flatnonzero((roads["ow"] == 1) & roads["hw"].isin(HALF) & key.notna())
    for _, group in pd.Series(idx).groupby(key.iloc[idx].to_numpy()):
        members = group.to_list()
        for i in members:
            best = None
            for j in members:
                if i != j and (gap := pair_gap(geoms[i], geoms[j])) is not None:
                    if best is None or gap < best[0]:
                        best = (gap, j)
            if best:
                gap, j = best
                out.iloc[i, out.columns.get_loc("w")] = gap + (w[i] + w[j]) / 2
                out.iloc[i, out.columns.get_loc("dc")] = 1
                out.iloc[i, out.columns.get_loc("pair")] = j
    out["w"] = out["w"].round(1)
    return out


GAP_CAP_SOURCE = 3
GAP_NARROW_RATIO = 2.5


def apply_gap(est: pd.DataFrame, gap: np.ndarray, hw: pd.Series) -> pd.DataFrame:
    """Add gp (p25 building gap) and wf (estimate may be too narrow), and cap w at the gap.

    A road with a gap and w above it gets w = gap and ws = 3. A gap over 2.5 x w on a
    non-service road keeps w and sets wf = 1.
    """
    out = est.assign(gp=np.round(gap, 1), wf=np.nan)
    has = ~np.isnan(gap)
    cap = has & (out["w"] > out["gp"])
    out.loc[cap, "w"] = out.loc[cap, "gp"]
    out.loc[cap, "ws"] = GAP_CAP_SOURCE
    out.loc[has & ~cap & (hw != "service") & (gap > GAP_NARROW_RATIO * out["w"]), "wf"] = 1
    return out
