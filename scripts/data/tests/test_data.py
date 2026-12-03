import sys
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import pytest
from shapely.geometry import LineString, box

sys.path.insert(0, str(Path(__file__).parents[1]))
import buildings  # noqa: E402
import cells  # noqa: E402
import gaps  # noqa: E402
import ordinances  # noqa: E402
import osm  # noqa: E402
import widths  # noqa: E402
import zoning  # noqa: E402


def test_height_rule():
    # height wins, then floors x 3.2, then the 9 m default; zero and missing count as absent
    h, src = buildings.height_rule([12.5, 0, np.nan, np.nan, 20], [4, 5, 5, np.nan, np.nan])
    assert np.allclose(h, [12.5, 16.0, 16.0, 9.0, 20.0])
    assert list(src) == [0, 1, 1, 3, 0]


def test_height_order_with_google():
    g = [30.0, 30.0, 30.0, 2.0, np.nan]
    h, src = buildings.height_rule([12.5, 0, 0, 0, 0], [4, 5, 0, 0, 0], g)
    assert np.allclose(h, [12.5, 16.0, 30.0, 9.0, 9.0])
    assert list(src) == [0, 1, 2, 3, 3]


def test_google_p90():
    arr = np.zeros((10, 10))  # 20 m x 20 m, top-left (1000, 2000)
    arr[2:6, 2:6] = np.arange(1, 17).reshape(4, 4)  # pixels x 1004-1012, y 1988-1996
    geom = box(1004, 1988, 1012, 1996)
    assert np.isclose(
        buildings.google_p90([geom], arr, (1000, 2000))[0], np.percentile(range(1, 17), 90)
    )
    # no pixel centre inside: falls back to all touched pixels
    tiny = box(1004.2, 1995.2, 1004.8, 1995.8)
    assert buildings.google_p90([tiny], arr, (1000, 2000))[0] == 1.0
    # only zero pixels: no height
    assert np.isnan(buildings.google_p90([box(1014, 1982, 1018, 1986)], arr, (1000, 2000))[0])


def test_width_from_lanes():
    assert widths.own_width("primary", 4, False, None) == (4 * 3.25 + 6, 1)
    assert widths.own_width("primary", 3, True, None) == (3 * 3.25 + 3, 1)
    assert widths.own_width("residential", None, False, None) == (8, 2)
    assert widths.own_width("residential", 2, False, 5.0) == (5.0, 0)


def test_dual_carriageway_pairing():
    roads = pd.DataFrame(
        {
            "hw": ["primary"] * 3,
            "w": [np.nan] * 3,
            "ln": [3, 3, 3],
            "ow": [1, 1, 1],
            "n": ["A Road", "A Road", "A Road"],
            "ref": [None] * 3,
        }
    )
    geoms = [
        LineString([(0, 0), (200, 0)]),
        LineString([(200, 20), (0, 20)]),
        LineString([(0, 400), (200, 400)]),  # same name, 400 m away: no partner
    ]
    est = widths.estimate(roads, geoms)
    own = 3 * 3.25 + 3
    assert list(est["dc"].fillna(0)) == [1, 1, 0]
    assert np.allclose(est["w"][:2], round(20 + own, 1))
    assert est["w"][2] == round(own, 1)


def test_cell_of_uses_floor_for_negative_and_boundary_values():
    assert cells.cell_of(0, 0) == (0, 0)
    assert cells.cell_of(499.9, 500) == (0, 1)
    assert cells.cell_of(-0.1, -500.1) == (-1, -2)
    assert cells.cell_key(*cells.cell_of(660250, 1518700)) == "1320_3037"


def test_normalize_zone():
    assert zoning.normalize_zone(" ย. ๑๐ ") == "ย.10"
    assert zoning.normalize_zone("ย.\t๕\n") == "ย.5"
    assert zoning.normalize_zone("ย.10") == "ย.10"


def _street(extra_roads=()):
    """Road along x with 3 m wide buildings 8 m away on both sides."""
    road = LineString([(0, 0), (100, 0)])
    bs = [box(0, 8, 100, 11), box(0, -11, 100, -8)]
    roads = [road, *extra_roads]
    return roads, bs, np.full(len(roads), np.nan), np.zeros(len(roads), bool)


def test_gap_between_buildings():
    roads, bs, partners, no_cross = _street()
    assert gaps.gap_p25(roads, partners, bs, no_cross)[0] == 16


def test_gap_skips_junction_and_open_sides():
    # a cross street at x = 52 blocks the stations at 45 and 55 only
    roads, bs, partners, no_cross = _street([LineString([(52, -20), (52, 20)])])
    assert gaps.gap_p25(roads, partners, bs, no_cross)[0] == 16
    # a road crossing every ray leaves no valid station
    roads, bs, partners, no_cross = _street([LineString([(0, 4), (100, 4)])])
    assert np.isnan(gaps.gap_p25(roads, partners, bs, no_cross)[0])
    # no building on one side
    roads, bs, partners, no_cross = _street()
    assert np.isnan(gaps.gap_p25(roads, partners, bs[:1], no_cross)[0])


def test_gap_dual_carriageway_uses_mid_line():
    a, b = LineString([(0, -10), (100, -10)]), LineString([(100, 10), (0, 10)])
    bs = [box(0, 18, 100, 20), box(0, -20, 100, -18)]
    g = gaps.gap_p25([a, b], np.array([1.0, 0.0]), bs, np.zeros(2, bool))
    assert np.allclose(g, 36)


def test_gap_caps_width_and_flags_narrow():
    est = pd.DataFrame({"w": [20.0, 8.0, 6.0, 20.0], "ws": [2, 2, 2, 2]})
    out = widths.apply_gap(
        est,
        np.array([16.04, 30.0, 30.0, np.nan]),
        pd.Series(["primary", "residential", "service", "primary"]),
    )
    assert list(out["w"]) == [16.0, 8.0, 6.0, 20.0]
    assert list(out["ws"]) == [3, 2, 2, 2]
    assert list(out["wf"].fillna(0)) == [0, 1, 0, 0]
    assert out["gp"][0] == 16.0


def test_platform_status():
    assert osm.platform_status({"railway": "station"}) == "operating"
    assert (
        osm.platform_status({"railway": "construction", "construction": "station"})
        == "construction"
    )
    assert osm.platform_status({"railway": "station", "construction": "yes"}) == "construction"
    assert (
        osm.platform_status({"railway": "station", "name:en": "X (under construction)"})
        == "construction"
    )
    # only on construction lines
    assert osm.platform_status({"railway": "platform"}, True, False) == "construction"
    assert osm.platform_status({"railway": "platform"}, True, True) == "operating"
    assert osm.platform_status({"railway": "platform"}, False, False) == "operating"


def _ordinance_rows():
    sq = lambda x: box(100.0 + x, 13.0, 100.001 + x, 13.001)  # noqa: E731
    rows = [
        ("2.1", "บริเวณที่ 1", sq(0)),  # touches ย.10
        ("2.1", "บริเวณที่ 2", sq(0.0005)),  # second zone of the same ordinance, overlaps ย.10
        ("3.1", "x", sq(0)),  # excluded
        ("7.2", "x", sq(0)),  # excluded
        ("2.8", "x", sq(0.5)),  # far from ย.10
    ]
    return gpd.GeoDataFrame(
        {
            "BD_CODE": [r[0] for r in rows],
            "BD_SHORTNAME": [f" short {r[0]} " for r in rows],
            "BD_SITE": [r[1] for r in rows],
            "BD_URL1": ["http://x/a.pdf "] * len(rows),
        },
        geometry=[r[2] for r in rows],
        crs=4326,
    )


def test_ordinances_keep_only_touching_and_not_excluded():
    y10 = box(100.0004, 13.0004, 100.0006, 13.0006)
    out = ordinances.select(_ordinance_rows(), y10)
    assert list(out.c) == ["2.1"]  # one merged row; 3.1 and 7.2 excluded; 2.8 too far
    assert out.y.iloc[0] == 2522
    assert out.e.iloc[0] == "Victory Monument surroundings"
    assert out.t.iloc[0] == "short 2.1"
    assert "u" not in out.columns
    assert out.geometry.iloc[0].geom_type == "Polygon"  # the two zones merge into one polygon
    assert out.geometry.iloc[0].contains(box(100.0004, 13.0004, 100.0006, 13.0006))


def test_ordinances_thai_name_loses_the_year():
    rows = _ordinance_rows()
    rows["BD_SHORTNAME"] = "ข้อบัญญัติฯรอบอนุสาวรีย์ พ.ศ. ๒๕๒๒ และฉบับที่ ๒ พ.ศ. ๒๕๓๕"
    out = ordinances.select(rows, box(100.0004, 13.0004, 100.0006, 13.0006))
    assert out.t.iloc[0] == "ข้อบัญญัติฯรอบอนุสาวรีย์"


def test_ordinances_unknown_code_stops_the_run():
    rows = _ordinance_rows()
    rows.loc[0, "BD_CODE"] = "9.9"
    with pytest.raises(SystemExit, match="9.9"):
        ordinances.select(rows, box(100.0004, 13.0004, 100.0006, 13.0006))
