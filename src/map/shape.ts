import * as THREE from 'three';
import { groupRings } from '../engine/geo';
import type { XY } from '../types';

/** A ring that can become a mesh. A non-finite point would give THREE a NaN radius. */
export const meshable = (ring: number[][]) =>
  ring.length >= 3 && ring.flat().every(Number.isFinite);

const points = (ring: XY[]) => ring.map(([x, y]) => new THREE.Vector2(x, y));

export const ringShape = (ring: XY[]) => new THREE.Shape(points(ring));

/** One shape per outer ring, with its holes. Counter-clockwise rings are outer, clockwise rings are holes. */
export function shapesOf(rings: XY[][]): THREE.Shape[] {
  return groupRings(rings.filter(meshable)).map(({ outer, holes }) => {
    const shape = ringShape(outer);
    shape.holes = holes.map((h) => new THREE.Path(points(h)));
    return shape;
  });
}

/** An extruded solid from z0 to z1 that casts and receives shadows. */
export function solid(shape: THREE.Shape, z0: number, z1: number, material: THREE.Material) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false });
  geometry.translate(0, 0, z0);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
