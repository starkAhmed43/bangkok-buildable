import type { LineString, Point, Polygon } from 'geojson';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getBuildings, loadView, onBuildings } from '../data/cells';
import type { PlotDraw } from '../map/draw';
import { cameraFor, FRAME_PITCH, MAX_FRAME_ZOOM } from '../map/frame';
import { withoutOverlap } from '../map/overlap';
import type { LngLat } from '../types';
import MapKey from './MapKey';
import { BRAND, PANEL_W, PHONE_MAX_W, SHEET, ZONE_FILL_OPACITY } from './tokens';

// Vite must bundle the worker with its shared chunk, so pass its URL explicitly.
maplibregl.setWorkerUrl(workerUrl);

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
export const START_CENTER: [number, number] = [100.56, 13.735];

export interface MapHandle extends PlotDraw {
  /**
   * Show the plot in the free part of the map, clear of the panel or sheet.
   * A bearing tilts the view and turns it, with the plot at about a third of the free width.
   * Null fits the plot, flat and north up. The zoom keeps the top of the envelope in view.
   */
  frame(
    ring: LngLat[],
    bearing: number | null,
    /** Sheet height (share of the screen, phone) and the envelope height in metres. */
    view?: { sheet: number; heightM: number },
  ): void;
  /** Add the three.js layer below the drawing layers. Does nothing if it is there. */
  add3d(layer: maplibregl.CustomLayerInterface): void;
  /** Draw a 500 m ring around a rail platform. Null removes it. */
  setRing(platform: Point | LineString | Polygon | null): void;
  /** Show rail lines under construction. */
  showConstruction(on: boolean): void;
  /** Hide the map buildings that overlap the plot. Null shows them all. */
  hideUnder(ring: LngLat[] | null): void;
  /** Show or hide the flat map buildings. The shadow view draws its own. */
  showContext(on: boolean): void;
}

const ATTRIBUTION =
  'Buildings: Overture Maps Foundation, Google Open Buildings · Roads and rail: © OpenStreetMap contributors · Zoning and control areas: Bangkok Metropolitan Administration';
const ZONE_COLOR = BRAND.zone;
const RAIL_COLOR = '#c0392b';
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const RING_M = 500;
const TEST = new URLSearchParams(location.search).has('test');
/** Share of the free map width that the plot takes in the tilted view. */
const PLOT_SHARE = { desktop: 0.3, phone: 0.6 };

interface Props {
  onPlot: (ring: LngLat[] | null) => void;
  handle: MutableRefObject<MapHandle | null>;
  /** The map and its handle are ready. */
  onReady: () => void;
  /** Test only: text for the `data-highlight` attribute. Shows with ?test in the URL. */
  highlight?: string;
}

export default function MapView({ onPlot, handle, onReady, highlight }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const onPlotRef = useRef(onPlot);
  onPlotRef.current = onPlot;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const [keyHost] = useState(() => {
    const el = document.createElement('div');
    el.className = 'maplibregl-ctrl map-key-host';
    return el;
  });

  useEffect(() => {
    let unsubscribe = () => {};
    const debug3d = new URLSearchParams(location.search).has('debug3d');
    const map = new maplibregl.Map({
      container: ref.current!,
      style: STYLE_URL,
      center: START_CENTER,
      zoom: 15,
      pitch: debug3d ? 60 : 0,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl(), 'top-left');
    // On a phone the attribution sits at the top, so it does not cover the map above the sheet.
    map.addControl(
      new maplibregl.AttributionControl({ compact: true, customAttribution: ATTRIBUTION }),
      window.innerWidth <= PHONE_MAX_W ? 'top-right' : 'bottom-right',
    );
    // Added after the attribution, so MapLibre stacks the key above it in the bottom right.
    map.addControl({ onAdd: () => keyHost, onRemove: () => keyHost.remove() }, 'bottom-right');
    map.on('load', () => {
      // Start the compact attribution folded, so it shows as one small icon.
      if (window.innerWidth <= PHONE_MAX_W) {
        const attrib = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
        attrib?.classList.remove('maplibregl-compact-show');
        attrib?.removeAttribute('open');
      }
      map.addSource('y10', {
        type: 'geojson',
        data: `${import.meta.env.BASE_URL}data/y10-areas.geojson`,
      });
      map.addLayer({
        id: 'y10-fill',
        type: 'fill',
        source: 'y10',
        paint: { 'fill-color': ZONE_COLOR, 'fill-opacity': ZONE_FILL_OPACITY },
      });
      map.addLayer({
        id: 'y10-line',
        type: 'line',
        source: 'y10',
        paint: { 'line-color': ZONE_COLOR, 'line-width': 1.5 },
      });
      map.addSource('context', { type: 'geojson', data: getBuildings() });
      map.addLayer({
        id: 'context-buildings',
        type: 'fill-extrusion',
        source: 'context',
        minzoom: 14,
        filter: ['!=', ['get', 'near'], 1],
        paint: {
          'fill-extrusion-color': ['case', ['==', ['get', 's'], 3], '#dedede', '#c6c6c6'],
          'fill-extrusion-height': ['get', 'h'],
          'fill-extrusion-opacity': 0.9,
        },
      });
      // Buildings next to the plot are see-through, so they do not hide the design.
      map.addLayer({
        id: 'context-near',
        type: 'fill-extrusion',
        source: 'context',
        minzoom: 14,
        filter: ['==', ['get', 'near'], 1],
        paint: {
          'fill-extrusion-color': '#c6c6c6',
          'fill-extrusion-height': ['get', 'h'],
          'fill-extrusion-opacity': 0.25,
        },
      });
      const source = map.getSource('context') as maplibregl.GeoJSONSource;
      // Buildings that overlap the plot stay out of the layer. Turf loads when a plot exists.
      let under: LngLat[] | null = null;
      let turf: typeof import('@turf/turf') | null = null;
      const showBuildings = () =>
        source.setData(
          under && turf ? withoutOverlap(getBuildings(), under, turf) : getBuildings(),
        );
      unsubscribe = onBuildings(showBuildings);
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

      map.addSource('ring', { type: 'geojson', data: EMPTY });
      map.addLayer({
        id: 'ring',
        type: 'line',
        source: 'ring',
        paint: { 'line-color': RAIL_COLOR, 'line-width': 2, 'line-dasharray': [3, 2] },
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
              paint: { 'line-color': RAIL_COLOR, 'line-width': 2 },
            },
            'ring',
          );
        }
        map.setFilter('rail', construction ? null : ['==', ['get', 'status'], 'operating']);
        map.setPaintProperty('rail', 'line-color', [
          'case',
          ['==', ['get', 'status'], 'operating'],
          RAIL_COLOR,
          '#8a8f98',
        ]);
      };
      const add3d = (layer: maplibregl.CustomLayerInterface) => {
        if (map.getLayer(layer.id)) return;
        const firstDraw = map.getStyle().layers.find((l) => l.id.startsWith('td-'))?.id;
        map.addLayer(layer, firstDraw);
      };
      if (debug3d) {
        import('../map/scene3d').then(({ threeLayer }) => {
          add3d(threeLayer);
          threeLayer.setOrigin(START_CENTER);
          threeLayer.addDebugBox();
        });
      }
      // Terra Draw loads after the map shows. Calls wait for it.
      const drawing = import('../map/draw').then(({ createDraw }) =>
        createDraw(map, (ring) => onPlotRef.current(ring)),
      );
      const draw: PlotDraw = {
        start: () => void drawing.then((d) => d.start()),
        clear: () => void drawing.then((d) => d.clear()),
        setPlot: (ring) => void drawing.then((d) => d.setPlot(ring)),
        stop: () => void drawing.then((d) => d.stop()),
      };
      handle.current = {
        ...draw,
        add3d,
        hideUnder: async (ring) => {
          under = ring;
          if (ring) turf ??= await import('@turf/turf');
          showBuildings();
        },
        frame: (ring, bearing, view) => {
          const lngs = ring.map((p) => p[0]);
          const lats = ring.map((p) => p[1]);
          const phone = window.innerWidth <= PHONE_MAX_W;
          const edge = 32;
          // A tall sheet hides most of the map, so the view fits the middle height at most.
          const sheet = Math.min(view?.sheet ?? SHEET.peek, SHEET.middle);
          const padding = phone
            ? { top: 72, left: edge, right: edge, bottom: window.innerHeight * sheet + edge }
            : { top: 72, left: 72, bottom: edge, right: PANEL_W + edge };
          if (bearing !== null) {
            const free = window.innerWidth - padding.left - padding.right;
            const { center, zoom } = cameraFor(
              ring,
              free,
              phone ? PLOT_SHARE.phone : PLOT_SHARE.desktop,
              bearing,
              {
                freeHeightPx: window.innerHeight - padding.top - padding.bottom,
                heightM: view?.heightM ?? 0,
              },
            );
            map.easeTo({ center, zoom, pitch: FRAME_PITCH, bearing, padding, duration: 900 });
            return;
          }
          map.fitBounds(
            [
              [Math.min(...lngs), Math.min(...lats)],
              [Math.max(...lngs), Math.max(...lats)],
            ],
            {
              padding,
              maxZoom: MAX_FRAME_ZOOM,
              duration: 900,
              pitch: 0,
              bearing: 0,
            },
          );
        },
        setRing: async (platform) => {
          if (platform) showRail();
          const { buffer } = platform ? await import('@turf/turf') : { buffer: null };
          set(
            'ring',
            (platform && buffer?.(platform, RING_M, { units: 'meters', steps: 24 })) || EMPTY,
          );
        },
        showContext: (on) => {
          for (const id of ['context-buildings', 'context-near'])
            map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
        },
        showConstruction: (on) => {
          construction = on;
          showRail();
        },
      };
      onReadyRef.current();
      // Test hook, only with ?test in the URL. It exists once the map is ready.
      if (new URLSearchParams(location.search).has('test')) {
        drawing.then((d) => {
          (window as unknown as Record<string, unknown>).__setPlot = d.setPlot;
        });
      }
    });
    return () => {
      unsubscribe();
      handle.current?.stop();
      handle.current = null;
      map.remove();
    };
  }, [handle, keyHost]);

  return (
    <>
      <div ref={ref} className="map" data-highlight={TEST ? (highlight ?? '') : undefined} />
      {createPortal(<MapKey />, keyHost)}
    </>
  );
}
