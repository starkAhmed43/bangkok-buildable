import * as THREE from 'three';
import type { Design, FloorUse } from '../types';
import { BRAND, USE_KINDS, USE_STYLE } from '../ui/tokens';
import { meshable, ringShape, shapesOf, solid } from './shape';
import { threeLayer } from './threeLayer';

const material = (color: string, opacity = 1) =>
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
const FAIL_MAT = material(BRAND.fail);
const PICK_MAT = material(BRAND.pick);
const CORE_MAT = material(BRAND.core);
const LINE = new THREE.LineBasicMaterial({ color: '#333b44' });
const FAINT_LINE = new THREE.LineBasicMaterial({
  color: '#333b44',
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
    if (f.core && meshable(f.core) && !below)
      shown.push(solid(ringShape(f.core), f.z0, f.z1 + 0.05, CORE_MAT));
  });
  threeLayer.setGroup('design', shown);
}
