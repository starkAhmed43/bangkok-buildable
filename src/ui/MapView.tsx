import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { type MutableRefObject, useEffect, useRef } from 'react';
import { createDraw, type PlotDraw } from '../map/draw';
import { threeLayer } from '../map/threeLayer';
import type { LngLat } from '../types';

// Vite must bundle the worker with its shared chunk, so pass its URL explicitly.
maplibregl.setWorkerUrl(workerUrl);

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
export const START_CENTER: [number, number] = [100.56, 13.735];

export interface MapHandle extends PlotDraw {
  /** Zoom to the plot and tilt the map so the block shows. Does nothing if already tilted. */
  tilt(center: LngLat): void;
}

interface Props {
  onPlot: (ring: LngLat[] | null) => void;
  handle: MutableRefObject<MapHandle | null>;
}

export default function MapView({ onPlot, handle }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const onPlotRef = useRef(onPlot);
  onPlotRef.current = onPlot;

  useEffect(() => {
    const debug3d = new URLSearchParams(location.search).has('debug3d');
    const map = new maplibregl.Map({
      container: ref.current!,
      style: STYLE_URL,
      center: START_CENTER,
      zoom: 15,
      pitch: debug3d ? 60 : 0,
    });
    map.addControl(new maplibregl.NavigationControl(), 'top-left');
    map.on('load', () => {
      map.addSource('y10', {
        type: 'geojson',
        data: `${import.meta.env.BASE_URL}data/y10-areas.geojson`,
      });
      map.addLayer({
        id: 'y10-fill',
        type: 'fill',
        source: 'y10',
        paint: { 'fill-color': '#b5651d', 'fill-opacity': 0.12 },
      });
      map.addLayer({
        id: 'y10-line',
        type: 'line',
        source: 'y10',
        paint: { 'line-color': '#b5651d', 'line-width': 1.5 },
      });
      map.addLayer(threeLayer);
      if (debug3d) {
        threeLayer.setOrigin(START_CENTER);
        threeLayer.addDebugBox();
      }
      const draw = createDraw(map, (ring) => onPlotRef.current(ring));
      handle.current = {
        ...draw,
        tilt: (center) => {
          if (map.getPitch() < 40)
            map.easeTo({ center, zoom: Math.max(map.getZoom(), 17), pitch: 55, duration: 800 });
        },
      };
      // Test hook, only with ?test in the URL. It exists once the map is ready.
      if (new URLSearchParams(location.search).has('test')) {
        (window as unknown as Record<string, unknown>).__setPlot = draw.setPlot;
      }
    });
    return () => {
      handle.current?.stop();
      handle.current = null;
      map.remove();
    };
  }, [handle]);

  return <div ref={ref} className="map" />;
}
