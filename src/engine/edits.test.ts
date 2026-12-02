import { describe, expect, it } from 'vitest';
import type { LngLat, RoadFrontage } from '../types';
import { applyEdits, deriveEdits } from './edits';

const plot: LngLat[] = [
  [100.56, 13.735],
  [100.5604, 13.735],
  [100.5604, 13.7355],
  [100.56, 13.7355],
];
const f = (
  edge: number,
  widthM: number,
  roadId: string | null,
  src: RoadFrontage['widthSrc'] = 'osm',
): RoadFrontage => ({
  edge,
  widthM,
  widthSrc: src,
  name: null,
  roadId,
});
// 0.00001 degrees of longitude is about 1.1 m, so 0.00003 moves a corner about 3.3 m.
const moved = (dx: number): LngLat[] =>
  plot.map(([x, y], i) => [i === 0 || i === 3 ? x + dx : x, y]);

describe('frontage edits when the plot moves', () => {
  const detected = [f(0, 8, 'a'), f(1, 12, 'b')];
  it('keeps a width edit on the same road, even when the edge index changes', () => {
    const edits = deriveEdits(plot, detected, [f(0, 15, 'a', 'user'), f(1, 12, 'b')]);
    const next = applyEdits(edits, [f(2, 8, 'a'), f(1, 12, 'b')], moved(0.0001));
    expect(next).toEqual([f(1, 12, 'b'), f(2, 15, 'a', 'user')]);
  });
  it('keeps an edit on the same edge when the edge barely moved', () => {
    const edits = deriveEdits(plot, detected, [f(0, 15, 'a', 'user'), f(1, 12, 'b')]);
    const next = applyEdits(edits, [f(0, 8, 'other'), f(1, 12, 'b')], moved(0.00001));
    expect(next[0]).toMatchObject({ edge: 0, widthM: 15, widthSrc: 'user' });
  });
  it('drops the edit when the edge moved far and the road id is new', () => {
    const edits = deriveEdits(plot, detected, [f(0, 15, 'a', 'user'), f(1, 12, 'b')]);
    const next = applyEdits(edits, [f(0, 8, 'other'), f(1, 12, 'other2')], moved(0.0003));
    expect(next.map((x) => x.widthM)).toEqual([8, 12]);
  });
  it('keeps a removed frontage removed', () => {
    const edits = deriveEdits(plot, detected, [f(1, 12, 'b')]);
    expect(applyEdits(edits, detected, moved(0.00001)).map((x) => x.roadId)).toEqual(['b']);
  });
  it('keeps a frontage the user added by hand', () => {
    const edits = deriveEdits(plot, detected, [...detected, f(2, 8, null, 'user')]);
    expect(applyEdits(edits, detected, moved(0.00001)).map((x) => x.edge)).toEqual([0, 1, 2]);
    expect(applyEdits(edits, detected, moved(0.0003)).map((x) => x.edge)).toEqual([0, 1]);
  });
});
