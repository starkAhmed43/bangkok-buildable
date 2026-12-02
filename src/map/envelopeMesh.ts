import * as THREE from 'three';
import type { EngineResult } from '../types';
import { threeLayer } from './threeLayer';

const FILL = new THREE.MeshStandardMaterial({
  color: 0x3b8ed0,
  transparent: true,
  opacity: 0.3,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const LINE = new THREE.LineBasicMaterial({ color: 0x1d4f80 });

let shown: THREE.Object3D[] = [];
const disposeAll = () =>
  shown.forEach((o) => {
    (o as THREE.Mesh).geometry.dispose();
    (o.children[0] as THREE.LineSegments).geometry.dispose();
  });

/** Show the allowed envelope, or remove it when `result` is null. */
export function showEnvelope(result: EngineResult | null) {
  disposeAll();
  const objects: THREE.Object3D[] = [];
  for (const { z0, z1, rings } of result?.envelope ?? []) {
    for (const ring of rings) {
      const geometry = new THREE.ExtrudeGeometry(
        new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y))),
        {
          depth: z1 - z0,
          bevelEnabled: false,
        },
      );
      geometry.translate(0, 0, z0);
      const mesh = new THREE.Mesh(geometry, FILL);
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), LINE));
      objects.push(mesh);
    }
  }
  shown = objects;
  threeLayer.setObjects(objects);
  if (result) threeLayer.setOrigin(result.origin);
}
