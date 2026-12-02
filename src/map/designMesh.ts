import * as THREE from 'three';
import type { Design, FloorUse } from '../types';
import { ringShape, shapesOf, solid } from './shape';
import { threeLayer } from './threeLayer';

export const USE_STYLE: Record<FloorUse, { label: string; color: number }> = {
  residential: { label: 'Residential', color: 0xe8b86d },
  hotel: { label: 'Hotel', color: 0xc77dba },
  office: { label: 'Office', color: 0x5fa8d3 },
  retail: { label: 'Retail', color: 0xe07a5f },
  parking: { label: 'Parking', color: 0x9aa5b1 },
  lobby: { label: 'Lobby', color: 0x81b29a },
};
export const USE_KINDS = Object.keys(USE_STYLE) as FloorUse[];
export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

const material = (color: number, opacity = 1) =>
  new THREE.MeshStandardMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    side: THREE.DoubleSide,
  });
const USE_MAT = {} as Record<FloorUse, { up: THREE.Material; down: THREE.Material }>;
for (const k of USE_KINDS) {
  USE_MAT[k] = { up: material(USE_STYLE[k].color), down: material(USE_STYLE[k].color, 0.25) };
}
const FAIL_MAT = material(0xd32f2f);
const PICK_MAT = material(0xfff176);
const CORE_MAT = material(0x555a60);
const LINE = new THREE.LineBasicMaterial({ color: 0x333b44 });
const FAINT_LINE = new THREE.LineBasicMaterial({
  color: 0x333b44,
  transparent: true,
  opacity: 0.2,
});

let shown: THREE.Object3D[] = [];

/**
 * Show one design in 3D. Floors in `failing` turn red. The floor `picked` turns yellow.
 * Null removes the design.
 */
export function showDesign(
  design: Design | null,
  failing: ReadonlySet<number>,
  picked: number | null,
) {
  for (const o of shown) o.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
  shown = [];
  design?.floors.forEach((f, i) => {
    const below = f.z1 <= 0;
    const mat = failing.has(i)
      ? FAIL_MAT
      : i === picked
        ? PICK_MAT
        : below
          ? USE_MAT[f.use].down
          : USE_MAT[f.use].up;
    for (const shape of shapesOf(f.rings)) {
      const mesh = solid(shape, f.z0, f.z1, mat);
      mesh.add(
        new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), below ? FAINT_LINE : LINE),
      );
      shown.push(mesh);
    }
    if (f.core && f.core.length >= 3 && !below)
      shown.push(solid(ringShape(f.core), f.z0, f.z1 + 0.05, CORE_MAT));
  });
  threeLayer.setGroup('design', shown);
}
