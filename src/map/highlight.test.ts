import { describe, expect, it } from 'vitest';
import type { RulePlane } from '../types';
import { describeHover, edgeHover, planesForRule, ruleHover } from './highlight';

const plane = (id: string, kind: RulePlane['kind']): RulePlane => ({
  id,
  label: id,
  kind,
  polygon: [],
});
const PLANES = [
  plane('setback-0', 'setback'),
  plane('setback-2', 'setback'),
  plane('height-0', 'height'),
  plane('height-1', 'height'),
  plane('clearance', 'clearance'),
];

describe('planesForRule', () => {
  it('maps a road setback row to its plane', () => {
    expect(planesForRule('setback-2', PLANES)).toEqual(['setback-2']);
  });
  it('maps a water row to the setback plane of the same edge', () => {
    expect(planesForRule('water-0', PLANES)).toEqual(['setback-0']);
  });
  it('maps the height plane row to every height plane', () => {
    expect(planesForRule('height-plane', PLANES)).toEqual(['height-0', 'height-1']);
  });
  it('maps the clearance row to the clearance plane', () => {
    expect(planesForRule('clearance', PLANES)).toEqual(['clearance']);
  });
  it('gives nothing for a row with no plane', () => {
    for (const id of ['far', 'parking', 'height-plane-corner', 'side-rear', 'setback-1', 'water-1'])
      expect(planesForRule(id, PLANES)).toEqual([]);
    expect(planesForRule('clearance', PLANES.slice(0, 4))).toEqual([]);
  });
});

describe('ruleHover', () => {
  it('is null for a row with no plane', () => {
    expect(ruleHover('far', PLANES)).toBeNull();
  });
  it('marks a water row as water', () => {
    expect(ruleHover('water-0', PLANES)).toEqual({ planes: ['setback-0'], water: true, edge: 0 });
    expect(ruleHover('setback-2', PLANES)).toEqual({
      planes: ['setback-2'],
      water: false,
      edge: 2,
    });
  });
  it('marks no edge for a height or clearance row', () => {
    expect(ruleHover('clearance', PLANES)).toEqual({ planes: ['clearance'], water: false });
    expect(ruleHover('height-plane', PLANES)?.edge).toBeUndefined();
  });
});

describe('edgeHover and describeHover', () => {
  it('names the edge and its plane', () => {
    expect(describeHover(edgeHover(1, true))).toBe('edge=1 water planes=setback-1');
    expect(describeHover(edgeHover(0, false))).toBe('edge=0 planes=setback-0');
  });
  it('describes a slice and null', () => {
    expect(describeHover({ planes: [], slice: 3 })).toBe('slice=3');
    expect(describeHover(null)).toBeUndefined();
  });
});
