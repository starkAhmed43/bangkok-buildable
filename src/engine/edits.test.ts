import { describe, expect, it } from 'vitest';
import type { LngLat, RoadFrontage, WaterEdge } from '../types';
import { applyEdits, deriveEdits, remapWater } from './edits';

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

describe('water edges when the corner count changes', () => {
  const canal = (edge: number): WaterEdge => ({ edge, kind: 'channel', widthM: 5 });
  const mid = (a: LngLat, b: LngLat): LngLat => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

  it('gives water to both halves when a corner is added on the edge', () => {
    const next = [plot[0], mid(plot[0], plot[1]), plot[1], plot[2], plot[3]];
    expect(remapWater(plot, [canal(0)], next).map((w) => w.edge)).toEqual([0, 1]);
  });
  it('follows the edge when a corner is added before it', () => {
    const next = [plot[0], mid(plot[0], plot[1]), plot[1], plot[2], plot[3]];
    expect(remapWater(plot, [canal(2)], next)).toEqual([canal(3)]);
  });
  it('keeps the water data and moves only the edge number', () => {
    const large: WaterEdge = { edge: 1, kind: 'large' };
    const next = [plot[0], plot[1], mid(plot[1], plot[2]), plot[2], plot[3]];
    expect(remapWater(plot, [large], next)).toEqual([
      { ...large, edge: 1 },
      { ...large, edge: 2 },
    ]);
  });
  it('drops an edge that matches nothing', () => {
    const triangle = [plot[0], plot[1], plot[2]];
    expect(remapWater(plot, [canal(3)], triangle)).toEqual([]);
  });
  it('drops every edge when the plot is somewhere else', () => {
    expect(remapWater(plot, [canal(0)], moved(0.01))).toEqual([]);
  });
  it('keeps an edge when a corner is removed on a straight line', () => {
    const old = [plot[0], mid(plot[0], plot[1]), plot[1], plot[2], plot[3]];
    expect(remapWater(old, [canal(0), canal(1)], plot)).toEqual([canal(0)]);
  });
  const northM = (p: LngLat, m: number): LngLat => [p[0], p[1] + m / 110574];
  const eastM = (p: LngLat, m: number): LngLat => [
    p[0] + m / (111320 * Math.cos((p[1] * Math.PI) / 180)),
    p[1],
  ];

  it('keeps water on both edges when a new corner is dragged 20 m out', () => {
    const next = [plot[0], northM(mid(plot[0], plot[1]), -20), plot[1], plot[2], plot[3]];
    expect(remapWater(plot, [canal(0)], next).map((w) => w.edge)).toEqual([0, 1]);
  });
  it('keeps water when the corner next to the water edge is removed', () => {
    const bend = northM(eastM(plot[1], 1), 5);
    const old = [plot[0], plot[1], bend, plot[2], plot[3]];
    expect(remapWater(old, [canal(0)], [plot[0], bend, plot[2], plot[3]])).toEqual([canal(0)]);
  });
  it('keeps water when a corner far from the water edge is removed', () => {
    const old = [plot[0], plot[1], plot[2], northM(plot[3], -10), plot[3]];
    expect(remapWater(old, [canal(0)], plot)).toEqual([canal(0)]);
  });
  it('gives no water to a dry edge that touches the water edge at one corner', () => {
    const bend = eastM(plot[1], 1);
    const old = [plot[0], plot[1], bend, plot[2], plot[3]];
    expect(remapWater(old, [canal(0)], plot)).toEqual([canal(0)]);
    const next = [plot[0], plot[1], plot[2], mid(plot[2], plot[3]), plot[3]];
    expect(remapWater(plot, [canal(0)], next)).toEqual([canal(0)]);
  });
  it('gives no water to a new edge under 3 m long beside the water edge', () => {
    const c = northM(plot[1], 2);
    const e = eastM(c, -2);
    expect(remapWater(plot, [canal(0)], [plot[0], plot[1], c, e, plot[2], plot[3]])).toEqual([
      canal(0),
    ]);
  });
});
