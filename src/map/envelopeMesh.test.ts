import { describe, expect, it } from 'vitest';
import type { FloorSlice, XY } from '../types';
import { mergeSlices } from './envelopeMesh';

const box = (w: number, d = w): XY[][] => [
  [
    [0, 0],
    [w, 0],
    [w, d],
    [0, d],
  ],
];
const slice = (i: number, rings: XY[][]): FloorSlice => ({ z0: i * 3, z1: i * 3 + 3, rings });

describe('mergeSlices', () => {
  it('merges identical floors into one block', () => {
    const blocks = mergeSlices([0, 1, 2, 3].map((i) => slice(i, box(30))));
    expect(blocks).toHaveLength(1);
    expect([blocks[0].z0, blocks[0].z1]).toEqual([0, 12]);
  });

  it('splits at a setback step', () => {
    const blocks = mergeSlices([slice(0, box(30)), slice(1, box(30)), slice(2, box(24))]);
    expect(blocks.map((b) => [b.z0, b.z1])).toEqual([
      [0, 6],
      [6, 9],
    ]);
  });

  it('gives one block per floor on a height-plane taper', () => {
    expect(mergeSlices([30, 28, 26, 24].map((w, i) => slice(i, box(w))))).toHaveLength(4);
  });

  it('ignores a difference under 1 cm and keeps one over it', () => {
    expect(mergeSlices([slice(0, box(30)), slice(1, box(30.005))])).toHaveLength(1);
    expect(mergeSlices([slice(0, box(30)), slice(1, box(30.02))])).toHaveLength(2);
  });

  it('does not merge rings with a different vertex count or a gap in height', () => {
    const five: XY[][] = [[...box(30)[0], [0, 0.001]]];
    expect(mergeSlices([slice(0, box(30)), slice(1, five)])).toHaveLength(2);
    expect(mergeSlices([slice(0, box(30)), slice(2, box(30))])).toHaveLength(2);
  });

  it('does not change its input', () => {
    const input = [slice(0, box(30)), slice(1, box(30))];
    mergeSlices(input);
    expect(input[0].z1).toBe(3);
  });
});
