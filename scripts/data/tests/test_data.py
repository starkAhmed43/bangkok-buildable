import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parents[1]))
import buildings  # noqa: E402
import cells  # noqa: E402
import zoning  # noqa: E402


def test_height_rule():
    # height wins, then floors x 3.2, then the 9 m default; zero and missing count as absent
    h, src = buildings.height_rule([12.5, 0, np.nan, np.nan, 20], [4, 5, 5, np.nan, np.nan])
    assert np.allclose(h, [12.5, 16.0, 16.0, 9.0, 20.0])
    assert list(src) == [0, 1, 1, 2, 0]


def test_cell_of_uses_floor_for_negative_and_boundary_values():
    assert cells.cell_of(0, 0) == (0, 0)
    assert cells.cell_of(499.9, 500) == (0, 1)
    assert cells.cell_of(-0.1, -500.1) == (-1, -2)
    assert cells.cell_key(*cells.cell_of(660250, 1518700)) == "1320_3037"


def test_normalize_zone():
    assert zoning.normalize_zone(" ย. ๑๐ ") == "ย.10"
    assert zoning.normalize_zone("ย.\t๕\n") == "ย.5"
    assert zoning.normalize_zone("ย.10") == "ย.10"
