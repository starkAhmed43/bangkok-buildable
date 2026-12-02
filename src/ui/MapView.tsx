import * as turf from '@turf/turf';
import type { LineString, Point, Polygon } from 'geojson';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { type MutableRefObject, useEffect, useRef } from 'react';
import { getBuildings, loadView, onBuildings } from '../data/cells';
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
  /** Mark one plot edge on the map. Null removes the mark. */
  highlight(edge: [LngLat, LngLat] | null): void;
  /** Draw a 500 m ring around a rail platform. Null removes it. */
  setRing(platform: Point | LineString | Polygon | null): void;
  /** Show rail lines under construction. */
  showConstruction(on: boolean): void;
  /** Show or hide the flat map buildings. The shadow view draws its own. */
  showContext(on: boolean): void;
}

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const RING_M = 500;

interface Props {
  onPlot: (ring: LngLat[] | null) => void;
  handle: MutableRefObject<MapHandle | null>;
}

export default function MapView({ onPlot, handle }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const onPlotRef = useRef(onPlot);
  onPlotRef.current = onPlot;

  useEffect(() => {
    let unsubscribe = () => {};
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
      map.addSource('context', { type: 'geojson', data: getBuildings() });
      map.addLayer({
        id: 'context-buildings',
        type: 'fill-extrusion',
        source: 'context',
        minzoom: 14,
        paint: {
          'fill-extrusion-color': ['case', ['==', ['get', 's'], 3], '#dedede', '#c6c6c6'],
          'fill-extrusion-height': ['get', 'h'],
          'fill-extrusion-opacity': 0.9,
        },
      });
      const source = map.getSource('context') as maplibregl.GeoJSONSource;
      unsubscribe = onBuildings(() => source.setData(getBuildings()));
      let timer: ReturnType<typeof setTimeout>;
      const loadSeen = () => {
        clearTimeout(timer);
        if (map.getZoom() < 15) return;
        timer = setTimeout(() => {
          const { lng, lat } = map.getCenter();
          loadView([lng, lat]).catch(() => undefined);
        }, 400);
      };
      map.on('moveend', loadSeen);
      loadSeen();

      map.addSource('edge', { type: 'geojson', data: EMPTY });
      map.addSource('ring', { type: 'geojson', data: EMPTY });
      map.addLayer({
        id: 'ring',
        type: 'line',
        source: 'ring',
        paint: { 'line-color': '#c0392b', 'line-width': 2, 'line-dasharray': [3, 2] },
      });
      map.addLayer({
        id: 'edge',
        type: 'line',
        source: 'edge',
        paint: { 'line-color': '#e8871e', 'line-width': 6, 'line-opacity': 0.9 },
      });
      const set = (id: string, data: object) =>
        (map.getSource(id) as maplibregl.GeoJSONSource).setData(data as never);
      // Rail lines load when first needed. Operating lines show by default.
      let construction = false;
      const showRail = () => {
        if (!map.getSource('rail')) {
          map.addSource('rail', {
            type: 'geojson',
            data: `${import.meta.env.BASE_URL}data/rail.geojson`,
          });
          map.addLayer(
            {
              id: 'rail',
              type: 'line',
              source: 'rail',
              paint: { 'line-color': '#c0392b', 'line-width': 2 },
            },
            'ring',
          );
        }
        map.setFilter('rail', construction ? null : ['==', ['get', 'status'], 'operating']);
        map.setPaintProperty('rail', 'line-color', [
          'case',
          ['==', ['get', 'status'], 'operating'],
          '#c0392b',
          '#8a8f98',
        ]);
      };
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
        highlight: (edge) => set('edge', edge ? turf.lineString(edge) : EMPTY),
        setRing: (platform) => {
          if (platform) showRail();
          set(
            'ring',
            (platform && turf.buffer(platform, RING_M, { units: 'meters', steps: 24 })) || EMPTY,
          );
        },
        showContext: (on) =>
          map.setLayoutProperty('context-buildings', 'visibility', on ? 'visible' : 'none'),
        showConstruction: (on) => {
          construction = on;
          showRail();
        },
      };
      // Test hook, only with ?test in the URL. It exists once the map is ready.
      if (new URLSearchParams(location.search).has('test')) {
        (window as unknown as Record<string, unknown>).__setPlot = draw.setPlot;
      }
    });
    return () => {
      unsubscribe();
      handle.current?.stop();
      handle.current = null;
      map.remove();
    };
  }, [handle]);

  return <div ref={ref} className="map" />;
}
