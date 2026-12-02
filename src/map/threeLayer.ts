import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import type { LngLat } from '../types';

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
  private root = new THREE.Group();

  constructor() {
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(-50, -80, 120);
    this.scene.add(sun, this.root);
  }

  setOrigin(lngLat: LngLat) {
    this.origin = lngLat;
    this.map?.triggerRepaint();
  }

  setObjects(objects: THREE.Object3D[]) {
    this.root.clear();
    if (objects.length) this.root.add(...objects);
    this.map?.triggerRepaint();
  }

  /** Dev only: a 40 m box at the origin. */
  addDebugBox() {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(40, 40, 60),
      new THREE.MeshStandardMaterial({ color: 0xe0623a }),
    );
    box.position.z = 30;
    this.setObjects([box]);
  }

  onAdd(map: maplibregl.Map, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl,
      antialias: true,
    });
    this.renderer.autoClear = false;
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
    this.renderer!.render(this.scene, this.camera);
  }
}

export const threeLayer = new ThreeLayer();
