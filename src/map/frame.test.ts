import { describe, expect, it } from 'vitest';
import type { LngLat, RoadFrontage } from '../types';
import { cameraBearing, cameraFor, frontBearing } from './frame';

// Edge 0 runs along the south side, edge 2 along the north side.
const ring: LngLat[] = [
  [100, 13],
  [100.001, 13],
  [100.001, 13.001],
  [100, 13.001],
];
const road = (edge: number, widthM: number): RoadFrontage => ({
  edge,
  widthM,
  widthSrc: 'user',
  name: null,
  roadId: null,
});

describe('frontBearing', () => {
  it('looks north from a road on the south edge', () => {
    expect(frontBearing(ring, [road(0, 12)])).toBeCloseTo(0, 5);
  });
  it('looks south from a road on the north edge', () => {
    expect(frontBearing(ring, [road(2, 12)])).toBeCloseTo(180, 5);
  });
  it('uses the widest road', () => {
    expect(frontBearing(ring, [road(0, 8), road(2, 20)])).toBeCloseTo(180, 5);
  });
  it('is 0 without a frontage', () => {
    expect(frontBearing(ring, [])).toBe(0);
  });
});

describe('cameraFor', () => {
  // 40 m x 50 m plot near 13.7 N, 64 m across.
  const lat = 13.7354;
  const plot: LngLat[] = [
    [100.5, lat],
    [100.5 + 40 / (111320 * Math.cos((lat * Math.PI) / 180)), lat],
    [100.5 + 40 / (111320 * Math.cos((lat * Math.PI) / 180)), lat + 50 / 110574],
    [100.5, lat + 50 / 110574],
  ];
  const widthPx = (zoom: number, spanM: number) =>
    spanM / ((78271.517 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom);
  it('makes the plot width on screen take the share of the free width', () => {
    // Facing north, the width across the view is the 40 m east-west side.
    const { zoom } = cameraFor(plot, 400, 0.25, 0);
    expect(widthPx(zoom, 40)).toBeCloseTo(100, -1);
    // Facing east, the width across the view is the 50 m north-south side, so the view zooms out.
    expect(cameraFor(plot, 400, 0.25, 90).zoom).toBeCloseTo(zoom - Math.log2(50 / 40), 2);
    expect(cameraFor(plot, 400, 0.125, 0).zoom).toBeCloseTo(zoom - 1, 6);
  });
  it('stops at zoom 18.2 and centres on the plot', () => {
    const { zoom, center } = cameraFor(plot, 4000, 0.9, 0);
    expect(zoom).toBe(18.2);
    expect(center[0]).toBeCloseTo(100.5 + 20 / (111320 * Math.cos((lat * Math.PI) / 180)), 6);
  });
});

describe('cameraBearing', () => {
  const tower = (lng: number, lat: number, h: number): GeoJSON.Feature => ({
    type: 'Feature',
    properties: { h },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [lng, lat],
          [lng + 0.0001, lat],
          [lng + 0.0001, lat + 0.0001],
          [lng, lat],
        ],
      ],
    },
  });
  it('keeps the frontage side when nothing blocks the view', () => {
    expect(cameraBearing(ring, [road(0, 12)], [])).toBeCloseTo(0, 5);
  });
  it('turns to a side view when towers stand between the road and the plot', () => {
    // The road is south, so the camera stands south. Towers just south of the plot block it.
    const wall = [tower(100.0003, 12.9996, 120), tower(100.0006, 12.9996, 120)];
    const b = cameraBearing(ring, [road(0, 12)], wall);
    expect([90, 270]).toContain(Math.round(b));
  });
});

describe('cameraFor with a roof to fit', () => {
  it('zooms out for a tall envelope', () => {
    const flat = cameraFor(ring, 300, 0.6, 0, { freeHeightPx: 300, heightM: 0 });
    const tall = cameraFor(ring, 300, 0.6, 0, { freeHeightPx: 300, heightM: 200 });
    expect(tall.zoom).toBeLessThan(flat.zoom);
  });
});
