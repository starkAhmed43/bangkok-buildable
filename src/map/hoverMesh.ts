import * as THREE from 'three';
import { toLocal } from '../engine/geo';
import type { EngineResult, LngLat } from '../types';
import { BRAND, PLANE_STYLE } from '../ui/tokens';
import { dimPlanes, planeGeometry } from './envelopeMesh';
import type { Hover } from './highlight';
import { meshable, shapesOf, solid } from './shape';
import { threeLayer } from './threeLayer';

const CURTAIN_M = 15;
const BAND_HALF_M = 3;
const ON_TOP = 10;

const materials = new Map<string, THREE.Material>();
/** One material per kind, colour and opacity, made once and never freed, so a hover leaks nothing. */
const cached = <M extends THREE.Material>(key: string, make: () => M) => {
  if (!materials.has(key)) materials.set(key, make());
  return materials.get(key) as M;
};

/** Drawn on top of everything: no depth test, and a render order after the other groups. */
const overlay = (color: string, opacity: number) =>
  cached(
    `fill ${color} ${opacity}`,
    () =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
  );
const ROAD = BRAND.pick;
const WATER = BRAND.accent;

const quad = (points: [number, number, number][], material: THREE.Material) => {
  const geometry = new THREE.BufferGeometry().setFromPoints(
    points.map((p) => new THREE.Vector3(...p)),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return new THREE.Mesh(geometry, material);
};

/** A wall along the plot edge and a band on the ground. The wall shows from any camera angle. */
function edgeMeshes(a: [number, number], b: [number, number], color: string) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = ((a[1] - b[1]) / len) * BAND_HALF_M;
  const ny = ((b[0] - a[0]) / len) * BAND_HALF_M;
  const z = 0.1;
  return [
    quad(
      [
        [a[0], a[1], 0],
        [b[0], b[1], 0],
        [b[0], b[1], CURTAIN_M],
        [a[0], a[1], CURTAIN_M],
      ],
      overlay(color, 0.45),
    ),
    quad(
      [
        [a[0] + nx, a[1] + ny, z],
        [b[0] + nx, b[1] + ny, z],
        [b[0] - nx, b[1] - ny, z],
        [a[0] - nx, a[1] - ny, z],
      ],
      overlay(color, 0.9),
    ),
  ];
}

/**
 * Show what the panel points at: a plot edge, rule planes or one envelope slice. The meshes draw on top
 * of the scene. Other rule planes fade while a plane shows. Null removes it all.
 */
export function showHover(result: EngineResult | null, hover: Hover | null, plot: LngLat[] | null) {
  const objects: THREE.Object3D[] = [];
  const planes = (result?.planes ?? []).filter((p) => hover?.planes.includes(p.id));
  if (result && hover) {
    const color = hover.water ? WATER : ROAD;
    const ends =
      hover.edge !== undefined && plot?.[hover.edge]
        ? toLocal(result.origin, [plot[hover.edge], plot[(hover.edge + 1) % plot.length]])
        : null;
    if (ends) objects.push(...edgeMeshes(ends[0], ends[1], color));
    for (const { kind, polygon: pts } of planes) {
      if (!meshable(pts)) continue;
      // The setback strip: the ground between the plot edge and the setback line.
      if (kind === 'setback' && ends)
        objects.push(
          quad(
            [
              [...ends[0], 0.1],
              [...ends[1], 0.1],
              [pts[1][0], pts[1][1], 0.1],
              [pts[0][0], pts[0][1], 0.1],
            ],
            overlay(color, 0.5),
          ),
        );
      const c = kind === 'setback' ? color : PLANE_STYLE[kind].color;
      const mesh = new THREE.Mesh(planeGeometry(pts), overlay(c, 0.6));
      mesh.add(
        new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p))),
          cached(
            `line ${c}`,
            () => new THREE.LineBasicMaterial({ color: c, transparent: true, depthTest: false }),
          ),
        ),
      );
      objects.push(mesh);
    }
    const slice = hover.slice === undefined ? undefined : result.envelope[hover.slice];
    for (const shape of slice ? shapesOf(slice.rings) : []) {
      const mesh = solid(shape, slice!.z0, slice!.z1, overlay(ROAD, 0.55));
      mesh.castShadow = mesh.receiveShadow = false;
      objects.push(mesh);
    }
  }
  for (const o of objects)
    o.traverse((c) => {
      c.renderOrder = ON_TOP;
    });
  dimPlanes(planes.length > 0);
  threeLayer.setGroup('hover', objects);
}
