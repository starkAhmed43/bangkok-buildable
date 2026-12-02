import * as turf from '@turf/turf';
import * as THREE from 'three';
import { toLocal } from '../engine/geo';
import type { LngLat } from '../types';

const DEFAULT_H = 10;
const MATERIAL = new THREE.MeshStandardMaterial({ color: 0xcfd2d6 });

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
  const area = plot && turf.polygon([plot]);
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
        MATERIAL,
      );
      mesh.castShadow = mesh.receiveShadow = true;
      meshes.push(mesh);
    }
  }
  return meshes;
}
