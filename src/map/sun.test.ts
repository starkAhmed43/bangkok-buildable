import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bangkokAt, sunPosition } from './sun';
import { replaceGroup } from './threeLayer';

const deg = (r: number) => (r * 180) / Math.PI;
// Bangkok local time (UTC+7) to a Date.
const bkk = (y: number, mo: number, d: number, h: number, mi = 0) =>
  new Date(Date.UTC(y, mo - 1, d, h - 7, mi));

describe('sunPosition', () => {
  it('21 Jun near noon: high sun in the north', () => {
    // Solar noon in Bangkok at 100.5 E is about 12:08 local.
    const p = sunPosition(bkk(2026, 6, 21, 12, 8), 13.75, 100.5);
    expect(Math.abs(deg(p.altitudeRad) - 80.3)).toBeLessThan(1);
    expect(deg(p.azimuthRad)).toBeLessThan(90);
  });
  it('21 Dec near noon: sun in the south at about 53 degrees', () => {
    const p = sunPosition(bkk(2026, 12, 21, 12, 5), 13.75, 100.5);
    expect(Math.abs(deg(p.altitudeRad) - 52.8)).toBeLessThan(1);
    expect(Math.abs(deg(p.azimuthRad) - 180)).toBeLessThan(5);
  });
  it('sunrise is near 6:00 to 6:40 and the sun is down at 5:00', () => {
    expect(sunPosition(bkk(2026, 3, 21, 5), 13.75, 100.5).altitudeRad).toBeLessThan(0);
    const p = sunPosition(bkk(2026, 3, 21, 6, 40), 13.75, 100.5);
    expect(deg(p.altitudeRad)).toBeGreaterThan(0);
    expect(deg(p.azimuthRad)).toBeGreaterThan(80);
    expect(deg(p.azimuthRad)).toBeLessThan(100);
  });
  it('afternoon sun is in the west', () => {
    expect(deg(sunPosition(bkk(2026, 3, 21, 16), 13.75, 100.5).azimuthRad)).toBeGreaterThan(240);
  });
});

describe('replaceGroup', () => {
  it('replaces only the target group and disposes old geometry', () => {
    const a = new THREE.Group();
    const b = new THREE.Group();
    const old = new THREE.Mesh(new THREE.BoxGeometry());
    let disposed = false;
    old.geometry.addEventListener('dispose', () => {
      disposed = true;
    });
    const keep = new THREE.Mesh(new THREE.BoxGeometry());
    replaceGroup(a, [old]);
    replaceGroup(b, [keep]);
    const next = new THREE.Mesh(new THREE.BoxGeometry());
    replaceGroup(a, [next]);
    expect(disposed).toBe(true);
    expect(a.children).toEqual([next]);
    expect(b.children).toEqual([keep]);
  });
});

describe('bangkokAt', () => {
  it('gives the hour on the Bangkok calendar day, not the UTC day', () => {
    // 20:00 UTC on 3 Dec is 03:00 on 4 Dec in Bangkok.
    expect(bangkokAt(new Date(Date.UTC(2026, 11, 3, 20)), 15).toISOString()).toBe(
      '2026-12-04T08:00:00.000Z',
    );
    expect(bangkokAt(new Date(Date.UTC(2026, 11, 3, 5)), 15).toISOString()).toBe(
      '2026-12-03T08:00:00.000Z',
    );
  });
});
