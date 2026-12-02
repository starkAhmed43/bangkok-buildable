import * as THREE from 'three';
import type { EngineResult, RulePlane } from '../types';
import { shapesOf, solid } from './shape';
import { threeLayer } from './threeLayer';

export type PlaneKind = RulePlane['kind'];
export const PLANE_STYLE: Record<PlaneKind, { label: string; color: number }> = {
  setback: { label: 'Setback', color: 0xe8871e },
  height: { label: 'Height plane', color: 0x8e44ad },
  clearance: { label: 'Clearance', color: 0x2e9e5b },
};
export const PLANE_KINDS = Object.keys(PLANE_STYLE) as PlaneKind[];

const FILL = new THREE.MeshStandardMaterial({
  color: 0x3b8ed0,
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const LINE = new THREE.LineBasicMaterial({ color: 0x1d4f80 });
const FAINT_FILL = new THREE.MeshBasicMaterial({
  color: 0x3b8ed0,
  transparent: true,
  opacity: 0.04,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const FAINT_LINE = new THREE.LineBasicMaterial({
  color: 0x1d4f80,
  transparent: true,
  opacity: 0.3,
});
const PLANE_FILL = Object.fromEntries(
  PLANE_KINDS.map((k) => [
    k,
    new THREE.MeshBasicMaterial({
      color: PLANE_STYLE[k].color,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  ]),
) as Record<PlaneKind, THREE.MeshBasicMaterial>;
const PLANE_LINE = Object.fromEntries(
  PLANE_KINDS.map((k) => [k, new THREE.LineBasicMaterial({ color: PLANE_STYLE[k].color })]),
) as Record<PlaneKind, THREE.LineBasicMaterial>;

let shown: THREE.Object3D[] = [];
const disposeAll = () =>
  shown.forEach((o) => {
    o.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
  });

/** Triangulate a flat 3D polygon on the two axes where it has the most extent. */
function planeGeometry(points: [number, number, number][]) {
  const n = [0, 0, 0];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    n[0] += (p[1] - q[1]) * (p[2] + q[2]);
    n[1] += (p[2] - q[2]) * (p[0] + q[0]);
    n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  });
  const drop = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));
  const [a, b] = [0, 1, 2].filter((i) => i !== drop);
  const flat = points.map((p) => new THREE.Vector2(p[a], p[b]));
  const geometry = new THREE.BufferGeometry().setFromPoints(
    points.map((p) => new THREE.Vector3(...p)),
  );
  geometry.setIndex(THREE.ShapeUtils.triangulateShape(flat, []).flat());
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Show the envelope slices and the rule planes of the kinds in `kinds`. Null removes them.
 * With `faint`, the envelope is a pale outline so a design can show inside it.
 */
export function showEnvelope(
  result: EngineResult | null,
  kinds: ReadonlySet<PlaneKind>,
  faint = false,
) {
  disposeAll();
  const objects: THREE.Object3D[] = [];
  const planes: THREE.Object3D[] = [];
  for (const { z0, z1, rings } of result?.envelope ?? []) {
    for (const shape of shapesOf(rings)) {
      const mesh = solid(shape, z0, z1, faint ? FAINT_FILL : FILL);
      mesh.add(
        new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), faint ? FAINT_LINE : LINE),
      );
      objects.push(mesh);
    }
  }
  for (const { kind, polygon } of result?.planes ?? []) {
    if (!kinds.has(kind) || polygon.length < 3) continue;
    const mesh = new THREE.Mesh(planeGeometry(polygon), PLANE_FILL[kind]);
    mesh.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(polygon.map((p) => new THREE.Vector3(...p))),
        PLANE_LINE[kind],
      ),
    );
    planes.push(mesh);
  }
  shown = [...objects, ...planes];
  threeLayer.setGroup('envelope', objects);
  threeLayer.setGroup('planes', planes);
  if (result) threeLayer.setOrigin(result.origin);
}
