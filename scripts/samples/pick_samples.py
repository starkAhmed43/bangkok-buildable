"""Pick three hypothetical sample plots from the map data and print them as JSON.

Run: conda run -n bkk python scripts/samples/pick_samples.py
The plots are illustrations placed between existing buildings. They are not real parcels.
src/data/samples.ts holds the output. src/engine/golden.test.ts checks the frontages and results.
"""

import itertools
import json
import math
import sys
from pathlib import Path

from shapely.geometry import Polygon
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parent))
import geodata as g  # noqa: E402

ROADS, BLDS, TREE = g.world()
AREAS = g.areas()
NORTH_AREA = 8  # ย.10-1, the northernmost ย.10 area
AREAS_ALL = unary_union(list(AREAS.values()))
MAX_BLD_SHARE = 0.2
MAX_PLATFORM_M = 400  # the rule says 500 m; the margin covers the metric approximation


def unit(v):
    n = math.hypot(*v)
    return (v[0] / n, v[1] / n)


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1]


def dir_at(line, pt, step=15.0):
    """Unit direction of the line near the point nearest to `pt`."""
    s = line.project(pt)
    a, b = line.interpolate(max(s - step, 0)), line.interpolate(min(s + step, line.length))
    return unit((b.x - a.x, b.y - a.y))


def edge_offset(r):
    """Distance from the way centre line to the road edge, where the plot edge goes.

    A divided road is two ways. Its width is the outer-to-outer width, so each way sits
    (width - gap) / 2 from its own outer edge, where gap is the distance to the other way.
    """
    if not r["dc"]:
        return r["w"] / 2
    gaps = [
        d
        for o in ROADS.values()
        if o["id"] != r["id"] and o["name"] == r["name"] and o["dc"]
        if 8 < (d := o["line"].distance(r["line"])) < 40
    ]
    return (r["w"] - min(gaps)) / 2 if gaps else r["w"] / 2


def twin_side(r, mp, nm, near):
    """True if the other carriageway of a divided road lies on the normal's side of this one."""
    for o in near:
        if o["name"] == r["name"] and o["id"] != r["id"] and o["dc"]:
            q = o["line"].interpolate(o["line"].project(mp))
            if q.distance(mp) < 40 and dot(nm, (q.x - mp.x, q.y - mp.y)) > 0:
                return True
    return False


def clean(poly, area_id, own, near, min_gap=1.0):
    """Building share of the plot, or None if it leaves the area or touches a road.

    `area_id` None means any one area.
    """
    if not poly.is_valid or not poly.within(AREAS[area_id] if area_id else AREAS_ALL):
        return None
    for r in near:
        d = poly.distance(r["line"])
        if r["id"] in own or r["name"] in own:
            if d < 2:
                return None
        elif d < r["w"] / 2 + min_gap:
            return None
    return g.building_share(poly, TREE, BLDS)


def platform_gap(poly):
    return min(p.distance(poly) for _, p in g.platforms())


def corner_plot():
    """Parallelogram in the angle between a divided main road and a soi."""
    best = None
    mains = [r for r in ROADS.values() if r["w"] >= 16 and AREAS_ALL.intersects(r["line"])]
    for m in mains:
        for s in ROADS.values():
            if s["w"] >= 16 or s["name"] == m["name"] or s["line"].distance(m["line"]) > 3:
                continue
            xp = min(
                (s["line"].interpolate(t) for t in range(0, int(s["line"].length), 3)),
                key=lambda p: m["line"].distance(p),
            )
            near = [r for r in ROADS.values() if r["line"].distance(xp) < 250]
            um, us = dir_at(m["line"], xp), dir_at(s["line"], xp)
            mp = m["line"].interpolate(m["line"].project(xp))
            for t in (1, -1):  # the soi runs on both sides of the main road
                sp = s["line"].interpolate(s["line"].project(xp) + 25 * t)
                if sp.distance(xp) < 10:
                    continue
                v = unit((sp.x - xp.x, sp.y - xp.y))  # along the soi, away from the main road
                if abs(dot(v, um)) > 0.8:
                    continue
                nm = (-um[1], um[0])
                if dot(nm, (sp.x - xp.x, sp.y - xp.y)) < 0:
                    nm = (-nm[0], -nm[1])  # into the plot side of the main road
                if twin_side(m, mp, nm, near):
                    continue  # the other carriageway lies on this side
                for sm in (1, -1):  # which side of the soi
                    u = (um[0] * sm, um[1] * sm)  # along the main road
                    ns = (-us[1], us[0])
                    if dot(ns, u) < 0:
                        ns = (-ns[0], -ns[1])
                    # corner C: on the main-road edge line and on the soi edge line
                    p1 = (mp.x + nm[0] * edge_offset(m), mp.y + nm[1] * edge_offset(m))
                    p2 = (xp.x + ns[0] * s["w"] / 2, xp.y + ns[1] * s["w"] / 2)
                    det = um[0] * -us[1] + um[1] * us[0]
                    if abs(det) < 0.2:
                        continue
                    k = ((p2[0] - p1[0]) * -us[1] + (p2[1] - p1[1]) * us[0]) / det
                    c = (p1[0] + um[0] * k, p1[1] + um[1] * k)
                    for a, b in itertools.product(range(30, 111, 5), range(20, 111, 5)):
                        pts = [c, (c[0] + u[0] * a, c[1] + u[1] * a)]
                        pts += [
                            (pts[1][0] + v[0] * b, pts[1][1] + v[1] * b),
                            (c[0] + v[0] * b, c[1] + v[1] * b),
                        ]
                        poly = Polygon(pts)
                        if not 2500 <= poly.area <= 4000:
                            continue
                        share = clean(poly, None, {m["id"], s["id"], m["name"]}, near)
                        if (
                            share is None
                            or share > MAX_BLD_SHARE
                            or platform_gap(poly) > MAX_PLATFORM_M
                        ):
                            continue
                        key = (round(share, 3), abs(poly.area - 3200))
                        if not best or key < best[0]:
                            best = (key, poly, [m["id"], s["id"]])
    return best


def frames(road, step=10.0):
    """Points along a road with the unit direction and the two unit normals."""
    for t in range(0, int(road["line"].length), int(step)):
        p = road["line"].interpolate(t)
        u = dir_at(road["line"], p)
        for n in ((-u[1], u[0]), (u[1], -u[0])):
            yield p, u, n


def place(p, u, n, off, pts):
    """Plot ring from (along, inward) offsets. The road edge is `off` m from the centre line."""
    return Polygon(
        [(p.x + u[0] * a + n[0] * (off + b), p.y + u[1] * a + n[1] * (off + b)) for a, b in pts]
    )


def straight(road, p, u, length, tol=1.5):
    """The road stays within `tol` metres of the straight line over the plot frontage."""
    s = road["line"].project(p)
    ends = [road["line"].interpolate(min(s + d, road["line"].length)) for d in (0, length)]
    return all(abs((q.x - p.x) * -u[1] + (q.y - p.y) * u[0]) < tol for q in ends)


def soi_plot():
    """Rectangle on a soi of 6 m or less, with no other road near it."""
    best = None
    for r in ROADS.values():
        if r["w"] > 6 or r["dc"] or not AREAS_ALL.intersects(r["line"]) or r["line"].length < 50:
            continue
        near = [o for o in ROADS.values() if o["line"].distance(r["line"]) < 200]
        for p, u, n in frames(r):
            for length, depth in itertools.product(range(25, 51, 5), range(25, 51, 5)):
                poly = place(
                    p, u, n, r["w"] / 2, [(0, 0), (length, 0), (length, depth), (0, depth)]
                )
                if not 800 <= poly.area <= 1500 or not straight(r, p, u, length):
                    continue
                share = clean(poly, None, {r["id"], r["name"]}, near, min_gap=4.5)
                if share is None or share > MAX_BLD_SHARE:
                    continue
                key = (round(share, 3), abs(poly.area - 1100))
                if not best or key < best[0]:
                    best = (key, poly, [r["id"]])
    return best


def odd_plot():
    """Six-vertex plot with one concave corner in the northern area, on one road."""
    best = None
    area = AREAS[NORTH_AREA]
    for r in ROADS.values():
        if r["w"] < 6 or not area.intersects(r["line"]) or r["line"].length < 50:
            continue
        near = [o for o in ROADS.values() if o["line"].distance(r["line"]) < 200]
        off = edge_offset(r)
        for p, u, n in frames(r):
            if twin_side(r, p, n, near):
                continue
            for length, depth, jut, lean in itertools.product(
                range(35, 71, 5), range(30, 61, 5), (6, 12), (5, 10)
            ):
                pts = [
                    (0, 0),
                    (length, 0),
                    (length + jut, 0.5 * depth),
                    (0.6 * length, depth),
                    (0.45 * length, 0.55 * depth),
                    (-lean, 0.75 * depth),
                ]
                poly = place(p, u, n, off, pts)
                if not 1500 <= poly.area <= 3000 or poly.area / poly.convex_hull.area > 0.95:
                    continue
                if not straight(r, p, u, length):
                    continue
                share = clean(poly, NORTH_AREA, {r["id"], r["name"]}, near, min_gap=3.0)
                if share is None or share > MAX_BLD_SHARE:
                    continue
                key = (round(share, 3), abs(poly.area - 2200))
                if not best or key < best[0]:
                    best = (key, poly, [r["id"]])
    return best


def lnglat(poly):
    ring = [
        [round(x, 6), round(y, 6)]
        for x, y in (g.TO_LL(*c) for c in list(poly.exterior.coords)[:-1])
    ]
    return ring


if __name__ == "__main__":
    out = {}
    for name, find in (("corner", corner_plot), ("soi", soi_plot), ("odd", odd_plot)):
        best = find()
        if best is None:
            print(f"{name}: no candidate", file=sys.stderr)
            continue
        (share, _), poly, ids = best
        out[name] = {
            "areaM2": round(poly.area),
            "buildingShare": share,
            "roadIds": ids,
            "plot": lnglat(poly),
        }
    print(json.dumps(out))
