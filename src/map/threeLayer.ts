import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import type { LngLat } from '../types';

export type GroupName = 'envelope' | 'planes' | 'design' | 'context' | 'hover';
const GROUPS: GroupName[] = ['envelope', 'planes', 'design', 'context', 'hover'];
const SHADOW_RADIUS_M = 400;
// three.js lights do not scale by pi, so a surface shows albedo * light / pi. A sunlit roof gets
// about pi (ambient plus sun) and shows its own colour. A shaded face gets the ambient part and shows
// mid grey. Every face keeps the ambient part, so no face turns darker as the sun climbs.
const AMBIENT = 2;
const SUN = 1.2;
const SHADOW_OPACITY = 0.3;

/** Swap the children of one group and free the old geometries. Callers share or cache their materials, so these are not freed. */
export function replaceGroup(group: THREE.Group, objects: THREE.Object3D[]) {
  for (const old of group.children) old.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
  group.clear();
  if (objects.length) group.add(...objects);
}

/**
 * MapLibre custom layer that draws a three.js scene in the map's GL context.
 * Objects use local metres at the origin: x east, y north, z up.
 */
class ThreeLayer implements maplibregl.CustomLayerInterface {
  id = '3d-objects';
  type = 'custom' as const;
  renderingMode = '3d' as const;

  private origin: LngLat = [100.56, 13.735];
  private map?: maplibregl.Map;
  private renderer?: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private groups = Object.fromEntries(GROUPS.map((n) => [n, new THREE.Group()])) as Record<
    GroupName,
    THREE.Group
  >;
  private sun = new THREE.DirectionalLight(0xffffff, SUN);
  private ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * SHADOW_RADIUS_M, 2 * SHADOW_RADIUS_M),
    new THREE.ShadowMaterial({ opacity: SHADOW_OPACITY }),
  );
  private shadows = false;
  private shadowsDirty = true;

  constructor() {
    this.scene.add(new THREE.AmbientLight(0xffffff, AMBIENT), this.sun, this.sun.target);
    this.scene.add(...Object.values(this.groups));
    this.sun.position.set(-50, -80, 120);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -SHADOW_RADIUS_M;
    cam.right = cam.top = SHADOW_RADIUS_M;
    cam.near = 1;
    cam.far = 1500;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    // Push the lookup off the surface in metres, so roofs and walls do not shade themselves.
    this.sun.shadow.normalBias = 0.6;
    this.ground.receiveShadow = true;
    this.ground.visible = false;
    this.scene.add(this.ground);
  }

  setGroup(name: GroupName, objects: THREE.Object3D[]) {
    replaceGroup(this.groups[name], objects);
    this.shadowsDirty = true;
    this.map?.triggerRepaint();
  }

  /** Azimuth runs clockwise from north. The sun sits 800 m away along that direction. */
  setSun(azimuthRad: number, altitudeRad: number) {
    const c = Math.cos(altitudeRad);
    this.sun.position.set(
      Math.sin(azimuthRad) * c * 800,
      Math.cos(azimuthRad) * c * 800,
      Math.sin(altitudeRad) * 800,
    );
    const up = altitudeRad > 0;
    this.sun.intensity = up ? SUN : 0;
    this.sun.castShadow = up && this.shadows;
    this.shadowsDirty = true;
    this.map?.triggerRepaint();
  }

  setShadows(on: boolean) {
    this.shadows = on;
    this.sun.castShadow = on && this.sun.intensity > 0;
    this.ground.visible = on;
    if (this.renderer) {
      this.renderer.shadowMap.enabled = on;
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m) m.needsUpdate = true;
      });
    }
    this.shadowsDirty = true;
    this.map?.triggerRepaint();
  }

  setOrigin(lngLat: LngLat) {
    this.origin = lngLat;
    this.map?.triggerRepaint();
  }

  setObjects(objects: THREE.Object3D[]) {
    this.setGroup('envelope', objects);
  }

  /** Dev only: a 40 m box at the origin. */
  addDebugBox() {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(40, 40, 60),
      new THREE.MeshStandardMaterial({ color: 0xe0623a }),
    );
    box.position.z = 30;
    box.castShadow = box.receiveShadow = true;
    this.setObjects([box]);
    if (new URLSearchParams(location.search).has('shadows')) {
      this.setShadows(true);
      this.setSun(Math.PI * 0.75, Math.PI / 6);
    }
  }

  onAdd(map: maplibregl.Map, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl,
      antialias: true,
    });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.setShadows(this.shadows);
  }

  onRemove() {
    this.renderer?.dispose();
  }

  render(
    _gl: WebGLRenderingContext | WebGL2RenderingContext,
    args: maplibregl.CustomRenderMethodInput,
  ) {
    const merc = maplibregl.MercatorCoordinate.fromLngLat(this.origin, 0);
    const s = merc.meterInMercatorCoordinateUnits();
    // Local metres to mercator: x east, y north (mercator y points south), z up.
    const model = new THREE.Matrix4()
      .makeTranslation(merc.x, merc.y, merc.z)
      .scale(new THREE.Vector3(s, -s, s));
    this.camera.projectionMatrix = new THREE.Matrix4()
      .fromArray(args.defaultProjectionData.mainMatrix as unknown as number[])
      .multiply(model);
    this.renderer!.resetState();
    if (this.shadowsDirty) {
      this.renderer!.shadowMap.needsUpdate = true;
      this.shadowsDirty = false;
    }
    this.renderer!.render(this.scene, this.camera);
  }
}

export const threeLayer = new ThreeLayer();
