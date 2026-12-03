import * as THREE from 'three';
import type { EngineResult, FloorSlice, RulePlane, XY } from '../types';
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
const FLOOR_LINE = new THREE.LineBasicMaterial({
  color: BRAND.envelopeLine,
  transparent: true,
  opacity: 0.35,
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

const SAME_RING_M = 0.01;
const sameRings = (a: XY[][], b: XY[][]) =>
  a.length === b.length &&
  a.every(
    (r, i) =>
      r.length === b[i].length &&
      r.every(
        ([x, y], j) =>
          Math.abs(x - b[i][j][0]) <= SAME_RING_M && Math.abs(y - b[i][j][1]) <= SAME_RING_M,
      ),
  );

/** Join consecutive slices with the same rings (within 1 cm on every vertex) into one block. */
export function mergeSlices(slices: FloorSlice[]): FloorSlice[] {
  const blocks: FloorSlice[] = [];
  for (const s of slices) {
    const last = blocks[blocks.length - 1];
    if (last && Math.abs(last.z1 - s.z0) <= SAME_RING_M && sameRings(last.rings, s.rings))
      last.z1 = s.z1;
    else blocks.push({ ...s });
  }
  return blocks;
}

/** The floor levels that lie inside a merged block, with the rings of that block. */
function floorLevels(slices: FloorSlice[]) {
  const levels: { z: number; rings: XY[][] }[] = [];
  const blocks = mergeSlices(slices);
  for (const b of blocks)
    for (const s of slices)
      if (s.z0 > b.z0 + SAME_RING_M && s.z0 < b.z1 - SAME_RING_M && s.z1 <= b.z1 + SAME_RING_M)
        levels.push({ z: s.z0, rings: b.rings });
  return levels;
}

const floorLines = (rings: XY[][], z: number) =>
  new THREE.BufferGeometry().setFromPoints(
    rings.flatMap((r) =>
      r.flatMap((p, i) => {
        const q = r[(i + 1) % r.length];
        return [new THREE.Vector3(p[0], p[1], z), new THREE.Vector3(q[0], q[1], z)];
      }),
    ),
  );

let shown: THREE.Object3D[] = [];
const disposeAll = () =>
  shown.forEach((o) => {
    o.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
  });

/** Triangulate a flat 3D polygon, with its holes, on the two axes where it has the most extent. */
export function planeGeometry({ polygon: points, holes = [] }: RulePlane) {
  const n = [0, 0, 0];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    n[0] += (p[1] - q[1]) * (p[2] + q[2]);
    n[1] += (p[2] - q[2]) * (p[0] + q[0]);
    n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  });
  const drop = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));
  const [a, b] = [0, 1, 2].filter((i) => i !== drop);
  const flat = (r: [number, number, number][]) => r.map((p) => new THREE.Vector2(p[a], p[b]));
  const geometry = new THREE.BufferGeometry().setFromPoints(
    [points, ...holes].flat().map((p) => new THREE.Vector3(...p)),
  );
  geometry.setIndex(THREE.ShapeUtils.triangulateShape(flat(points), holes.map(flat)).flat());
  geometry.computeVertexNormals();
  return geometry;
}

/** Outline of a rule plane. A plane with holes outlines the holes, so the boundary of the strip stays visible. */
export const planeOutlines = ({ polygon, holes }: RulePlane, material: THREE.LineBasicMaterial) =>
  (holes?.length ? holes : [polygon]).map(
    (r) =>
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(r.map((p) => new THREE.Vector3(...p))),
        material,
      ),
  );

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
  for (const { z0, z1, rings } of mergeSlices(result?.envelope ?? [])) {
    for (const shape of shapesOf(rings)) {
      const mesh = solid(shape, z0, z1, faint ? FAINT_FILL : FILL);
      mesh.add(
        new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), faint ? FAINT_LINE : LINE),
      );
      objects.push(mesh);
    }
  }
  // Floor levels inside a block show as pale lines, so floors stay readable.
  if (!faint) {
    for (const { z, rings } of floorLevels(result?.envelope ?? [])) {
      const lines = new THREE.LineSegments(floorLines(rings, z), FLOOR_LINE);
      lines.castShadow = lines.receiveShadow = false;
      objects.push(lines);
    }
  }
  for (const plane of result?.planes ?? []) {
    const { kind } = plane;
    if (!kinds.has(kind) || !meshable(plane.polygon)) continue;
    const mesh = new THREE.Mesh(planeGeometry(plane), PLANE_FILL[kind]);
    mesh.add(...planeOutlines(plane, PLANE_LINE[kind]));
    planes.push(mesh);
  }
  shown = [...objects, ...planes];
  threeLayer.setGroup('envelope', objects);
  threeLayer.setGroup('planes', planes);
  if (result) threeLayer.setOrigin(result.origin);
}
