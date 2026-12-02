"""Measure the gap between buildings on both sides of each road (EPSG:32647)."""

import math

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString

STEP_M = 10
MAX_SIDE_M = 60
MIN_STATIONS = 3
PAIR_MAX_M = 40


def stations(
    line: LineString, partner: LineString | None
) -> list[tuple[float, float, float, float]]:
    """(x, y, nx, ny) every 10 m. With a partner, the point is the mid-line to its nearest point."""
    ds = np.arange(STEP_M / 2, line.length, STEP_M) if line.length > STEP_M else [line.length / 2]
    out = []
    for d in ds:
        p = line.interpolate(d)
        a, b = line.interpolate(max(d - 2, 0)), line.interpolate(min(d + 2, line.length))
        t = math.atan2(b.y - a.y, b.x - a.x)
        x, y = p.x, p.y
        if partner is not None:
            q = partner.interpolate(partner.project(p))
            if p.distance(q) > PAIR_MAX_M:
                continue
            x, y = (x + q.x) / 2, (y + q.y) / 2
        out.append((x, y, -math.sin(t), math.cos(t)))
    return out


def _first_hit(org, nrm, tree: STRtree, targets, drop=None) -> np.ndarray:
    """Distance from each origin along nrm to the nearest target within 60 m, else inf.

    `drop(ray, target)` returns a mask of hits to ignore.
    """
    rays = shapely.linestrings(np.stack([org, org + nrm * MAX_SIDE_M], axis=1))
    ri, ti = tree.query(rays, predicate="intersects")
    if drop is not None:
        keep = ~drop(ri, ti)
        ri, ti = ri[keep], ti[keep]
    d = shapely.distance(shapely.points(org[ri]), shapely.intersection(rays[ri], targets[ti]))
    best = np.full(len(org), np.inf)
    np.minimum.at(best, ri, d)
    return best


def gap_p25(geoms, partners, building_geoms, no_cross) -> np.ndarray:
    """25th percentile of station gaps per road, NaN with fewer than 3 valid stations.

    `partners[i]` is the dual carriageway partner row or NaN. A pair is one corridor: both
    ways pool their stations. A station is valid when both sides hit a building before any
    other road centreline. `no_cross[i]` marks roads that never block a ray (bridges, tunnels).
    """
    n = len(geoms)
    st = [stations(g, None if np.isnan(p) else geoms[int(p)]) for g, p in zip(geoms, partners)]
    own = np.repeat(np.arange(n), [len(s) for s in st])
    pair = np.where(np.isnan(partners), -1, partners).astype(int)[own]
    arr = np.array([s for ss in st for s in ss], float).reshape(-1, 4)
    org, nrm = arr[:, :2], arr[:, 2:]
    geoms, building_geoms = np.asarray(geoms, object), np.asarray(building_geoms, object)
    btree, rtree = STRtree(building_geoms), STRtree(geoms)

    def drop(ri, ti):
        return (ti == own[ri]) | (ti == pair[ri]) | no_cross[ti]

    gap = np.zeros(len(arr))
    ok = np.ones(len(arr), bool)
    for sign in (1, -1):
        hit = _first_hit(org, nrm * sign, btree, building_geoms)
        cross = _first_hit(org, nrm * sign, rtree, geoms, drop)
        ok &= (hit > 0) & (hit < cross)
        gap += hit
    gap[~ok] = np.nan
    per_way = np.split(gap, np.cumsum([len(s) for s in st])[:-1])  # own is sorted
    out = np.full(n, np.nan)
    for i, p in enumerate(partners):
        v = per_way[i] if np.isnan(p) else np.concatenate([per_way[i], per_way[int(p)]])
        v = v[~np.isnan(v)]
        if len(v) >= MIN_STATIONS:
            out[i] = np.percentile(v, 25)
    return out
