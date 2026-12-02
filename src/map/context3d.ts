import * as turf from '@turf/turf';
import * as THREE from 'three';
import { toLocal } from '../engine/geo';
import type { LngLat } from '../types';
import { NEAR_M } from './overlap';

const DEFAULT_H = 10;
const MATERIAL = new THREE.MeshStandardMaterial({ color: 0xcfd2d6 });
// Buildings next to the plot are see-through, as on the flat map. They still cast shadows.
const NEAR_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0xcfd2d6,
  transparent: true,
  opacity: 0.25,
  depthWrite: false,
});

/**
 * Extrude nearby building footprints into three.js meshes (local metres at `origin`).
 * Buildings that overlap `plot` are skipped. Without a plot, the one under the origin is skipped.
 */
export function buildContextMeshes(
  buildings: GeoJSON.Feature[],
  origin: LngLat,
  radiusM = 400,
  plot?: LngLat[],
): THREE.Object3D[] {
  const area = plot && turf.polygon([[...plot, plot[0]]]);
  const local = plot?.length ? toLocal(origin, plot) : [];
  const [x0, y0, x1, y1] = [
    Math.min(...local.map((p) => p[0])) - NEAR_M,
    Math.min(...local.map((p) => p[1])) - NEAR_M,
    Math.max(...local.map((p) => p[0])) + NEAR_M,
    Math.max(...local.map((p) => p[1])) + NEAR_M,
  ];
  const isNear = (ring: number[][]) =>
    local.length > 0 && ring.some(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
  const meshes: THREE.Object3D[] = [];
  for (const f of buildings) {
    const g = f.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    const h = Number(f.properties?.h) || DEFAULT_H;
    for (const rings of polys) {
      const [outer, ...holes] = rings.map((r) => toLocal(origin, r as LngLat[]));
      if (Math.hypot(outer[0][0], outer[0][1]) > radiusM) continue;
      const overlaps = area
        ? turf.booleanIntersects(area, turf.polygon(rings))
        : turf.booleanPointInPolygon(origin, turf.polygon(rings));
      if (overlaps) continue;
      const shape = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
      for (const hole of holes)
        shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
      const mesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }),
        isNear(outer) ? NEAR_MATERIAL : MATERIAL,
      );
      mesh.castShadow = mesh.receiveShadow = true;
      meshes.push(mesh);
    }
  }
  return meshes;
}
