import * as THREE from 'three';
import type { EngineResult, RulePlane } from '../types';
import { BRAND, PLANE_KINDS, PLANE_STYLE } from '../ui/tokens';
import { meshable, shapesOf, solid } from './shape';
import { threeLayer } from './threeLayer';

export type PlaneKind = RulePlane['kind'];

const FILL = new THREE.MeshStandardMaterial({
  color: BRAND.envelope,
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const LINE = new THREE.LineBasicMaterial({ color: BRAND.envelopeLine });
const FAINT_FILL = new THREE.MeshBasicMaterial({
  color: BRAND.envelope,
  transparent: true,
  opacity: 0.04,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const FAINT_LINE = new THREE.LineBasicMaterial({
  color: BRAND.envelopeLine,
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
  PLANE_KINDS.map((k) => [
    k,
    new THREE.LineBasicMaterial({ color: PLANE_STYLE[k].color, transparent: true }),
  ]),
) as Record<PlaneKind, THREE.LineBasicMaterial>;
const PLANE_OPACITY = { fill: 0.3, line: 1 };
const DIM_OPACITY = { fill: 0.05, line: 0.15 };

/** Fade every rule plane, so a plane drawn on top of them stands out. */
export function dimPlanes(on: boolean) {
  const o = on ? DIM_OPACITY : PLANE_OPACITY;
  for (const k of PLANE_KINDS) {
    PLANE_FILL[k].opacity = o.fill;
    PLANE_LINE[k].opacity = o.line;
  }
}

let shown: THREE.Object3D[] = [];
const disposeAll = () =>
  shown.forEach((o) => {
    o.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
  });

/** Triangulate a flat 3D polygon on the two axes where it has the most extent. */
export function planeGeometry(points: [number, number, number][]) {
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
    if (!kinds.has(kind) || !meshable(polygon)) continue;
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
