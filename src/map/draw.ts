import type * as maplibregl from 'maplibre-gl';
import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import type { LngLat } from '../types';

export interface PlotDraw {
  /** Start drawing a new plot. The old plot goes away. */
  start(): void;
  clear(): void;
  /** Put a plot on the map without drawing it by hand. */
  setPlot(ring: LngLat[]): void;
  stop(): void;
}

const EDIT = {
  feature: { draggable: true, coordinates: { midpoints: true, draggable: true, deletable: true } },
};

/** One plot at a time. `onPlot` gets the ring when drawing ends and after each edit. */
export function createDraw(map: maplibregl.Map, onPlot: (ring: LngLat[] | null) => void): PlotDraw {
  const draw = new TerraDraw({
    adapter: new TerraDrawMapLibreGLAdapter({ map }),
    // A corner within 40 px of the last one closes the polygon by default, which blocks round plots.
    modes: [
      new TerraDrawPolygonMode({ pointerDistance: 8 }),
      new TerraDrawSelectMode({ flags: { polygon: EDIT } }),
    ],
  });
  draw.start();

  const ringOf = (id: string | number): LngLat[] => {
    const geometry = draw.getSnapshotFeature(id)!.geometry as unknown as {
      coordinates: LngLat[][];
    };
    return geometry.coordinates[0].slice(0, -1);
  };
  const edit = (id: string | number) => {
    draw.setMode('select');
    draw.selectFeature(id);
  };

  draw.on('finish', (id, { action }) => {
    if (action === 'draw') {
      draw.removeFeatures(
        draw
          .getSnapshot()
          .filter((f) => f.id !== id)
          .map((f) => f.id!),
      );
      edit(id);
    }
    onPlot(ringOf(id));
  });
  draw.setMode('static');

  return {
    start() {
      draw.clear();
      onPlot(null);
      draw.setMode('polygon');
    },
    clear() {
      draw.clear();
      draw.setMode('static');
      onPlot(null);
    },
    setPlot(input) {
      const ring = input.map(([x, y]) => [+x.toFixed(9), +y.toFixed(9)] as LngLat);
      draw.clear();
      const [added] = draw.addFeatures([
        {
          type: 'Feature',
          properties: { mode: 'polygon' },
          geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
        },
      ]);
      if (!added.valid) throw new Error(added.reason);
      const id = draw.getSnapshot()[0].id!;
      edit(id);
      onPlot(ring);
    },
    stop: () => draw.stop(),
  };
}
