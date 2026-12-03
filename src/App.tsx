import { useCallback, useEffect, useRef, useState } from 'react';
import { getBuildings, loadAround, MAP_DATA_FAILED, onBuildings } from './data/cells';
import type { Platform } from './data/rail';
import type { SamplePlot } from './data/samples';
import { runEngine } from './engine/client';
import { deriveEdits, type Edits, remapWater } from './engine/edits';
import { MAX_VERTICES, simplifyPlot } from './engine/plot';
import { cameraBearing } from './map/frame';
import { describeHover, type Hover } from './map/highlight';
import { bangkokAt, sunPosition } from './map/sun';
import { FAR_CAP } from './rules/y10';
import type {
  BuildingType,
  EngineResult,
  LngLat,
  RoadFrontage,
  WaterEdge,
  WhatIf,
  ZoneInfo,
} from './types';
import { WaterContext } from './ui/Frontages';
import { HoverContext } from './ui/hover';
import MapView, { type MapHandle } from './ui/MapView';
import Panel, { type SheetHeight } from './ui/Panel';
import { type PLANE_KINDS, SHEET } from './ui/tokens';

type Scene = typeof import('./map/scene3d');
type PlaneKind = (typeof PLANE_KINDS)[number];

interface Site {
  plot: LngLat[];
  zone: ZoneInfo | null;
  warning?: string;
  detected: RoadFrontage[];
  frontages: RoadFrontage[];
  platform: Platform | null;
  railNote?: string;
  noRoadData: boolean;
  roadsFailed: boolean;
}

const SHADOW_RADIUS_M = 400;
/** Technical text from a failed fetch or a page that is not JSON. */
const TECHNICAL =
  /dynamically imported|Failed to fetch|NetworkError|Load failed|JSON|Unexpected token/i;
/** A message the user can read. The code behind a failed load stays out of sight. */
const plainError = (e: unknown) => {
  const text = String((e as Error)?.message ?? e);
  return TECHNICAL.test(text) ? MAP_DATA_FAILED : text;
};
const TEST = new URLSearchParams(location.search).has('test');

export default function App() {
  const handle = useRef<MapHandle | null>(null);
  const [plot, setPlot] = useState<LngLat[] | null>(null);
  const [buildingType, setBuildingType] = useState<BuildingType>('condo');
  const [site, setSite] = useState<Site | null>(null);
  const [result, setResult] = useState<EngineResult | null>(null);
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const [computing, setComputing] = useState(false);
  const [scene, setScene] = useState<Scene | null>(null);
  const edits = useRef<Edits | null>(null);
  const tilted = useRef(false);
  const [kinds, setKinds] = useState<ReadonlySet<PlaneKind>>(new Set<PlaneKind>(['height']));
  const [tab, setTab] = useState('site');
  const [construction, setConstruction] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [designParams, setDesignParams] = useState<Record<string, Record<string, number>>>({});
  const [waterEdges, setWaterEdges] = useState<WaterEdge[]>([]);
  const [waterLost, setWaterLost] = useState(false);
  const waterRef = useRef(waterEdges);
  waterRef.current = waterEdges;
  const lastPlot = useRef<LngLat[] | null>(null);
  const [bonuses, setBonuses] = useState<Record<string, number>>({});
  const [failing, setFailing] = useState<ReadonlySet<number>>(new Set());
  const [picked, setPicked] = useState<number | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const [shadowsOn, setShadowsOn] = useState(false);
  const [shadowError, setShadowError] = useState<string>();
  const [sheet, setSheet] = useState<SheetHeight>('peek');
  const bearing = useRef<number | null>(null);
  const [sunDate, setSunDate] = useState(() => bangkokAt(new Date(), 15));
  const [tooMany, setTooMany] = useState<number>();
  const [mapReady, setMapReady] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const queued = useRef<SamplePlot | null>(null);
  // Every plot comes through here: drawn, edited, sample or test hook. Too many corners stop the engine.
  const changePlot = useCallback((ring: LngLat[] | null) => {
    const simple = ring && simplifyPlot(ring);
    const over = simple && simple.length > MAX_VERTICES;
    setTooMany(over ? simple.length : undefined);
    if (ring) setDrawing(false);
    const next = over ? null : simple;
    // Edge numbers mean nothing on a plot with another corner count, so water edges follow their geometry.
    const prev = lastPlot.current;
    lastPlot.current = next;
    if ((next?.length ?? 0) !== (prev?.length ?? 0)) {
      const water = waterRef.current;
      setWaterEdges(prev && next ? remapWater(prev, water, next) : []);
      // A water edge that matches no new edge is lost. A cleared plot is not a loss.
      setWaterLost(prev && next ? water.some((e) => !remapWater(prev, [e], next).length) : false);
    }
    setPlot(next);
    setDesignParams({});
  }, []);
  const changeType = (type: BuildingType) => {
    setBuildingType(type);
    setDesignParams({});
  };
  const onFailing = useCallback((floors: number[]) => setFailing(new Set(floors)), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt reruns the lookup after an error
  useEffect(() => {
    let current = true;
    setComputing(false);
    setError(undefined);
    setResult(null);
    setSite(null);
    setLoading(plot !== null);
    if (!plot) {
      edits.current = null;
      tilted.current = false;
      return;
    }
    import('./ui/siteData')
      .then(({ loadSite }) => loadSite(plot, edits.current))
      .then(({ edits: next, ...data }) => {
        if (!current) return;
        edits.current = next;
        setSite({ plot, ...data });
        setLoading(false);
      })
      .catch((e) => {
        if (!current) return;
        setError(plainError(e));
        setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [plot, attempt]);

  // A failed load tries again when the connection comes back.
  useEffect(() => {
    if (error !== MAP_DATA_FAILED) return;
    const retry = () => setAttempt((n) => n + 1);
    window.addEventListener('online', retry, { once: true });
    return () => window.removeEventListener('online', retry);
  }, [error]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt reruns the engine after an error
  useEffect(() => {
    if (!plot || !site?.zone) return;
    let current = true;
    setComputing(true);
    runEngine({
      plot,
      zone: site.zone,
      buildingType,
      frontages: site.frontages,
      waterEdges,
      railDistanceM: site.platform?.distanceM ?? null,
      bonuses: Object.entries(bonuses)
        .filter(([, amount]) => amount > 0)
        .map(([id, amount]) => ({ id, amount })),
      designParams,
    })
      .then((next) => {
        if (!current || !next) return;
        setResult({
          ...next,
          notes: site.railNote ? [...next.notes, site.railNote] : next.notes,
        });
        setError(undefined);
        setComputing(false);
      })
      .catch((e) => {
        if (!current) return;
        setError(plainError(e));
        setComputing(false);
      });
    return () => {
      current = false;
    };
  }, [plot, site, buildingType, waterEdges, bonuses, designParams, attempt]);

  const design = result?.designs.find((d) => d.id === selected) ?? result?.designs[0] ?? null;
  // Load three.js once the first plot exists. The map and panel show without it.
  useEffect(() => {
    if (!plot || scene) return;
    import('./map/scene3d').then((s) => {
      handle.current?.add3d(s.threeLayer);
      setScene(s);
    });
  }, [plot, scene]);
  // The Envelope tab shows the envelope alone. The other tabs show the design inside a faint envelope.
  const designShown = tab !== 'envelope' && design !== null;
  useEffect(() => {
    scene?.showEnvelope(result, kinds, designShown);
  }, [scene, result, kinds, designShown]);
  useEffect(() => {
    scene?.showDesign(tab === 'envelope' ? null : design, failing, picked);
  }, [scene, design, failing, picked, tab]);
  // A new or cleared plot drops the highlight, so none stays on a plot that is gone.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the plot triggers it
  useEffect(() => setHover(null), [plot]);
  useEffect(() => {
    scene?.showHover(result, hover, plot);
  }, [scene, result, hover, plot]);
  const floorsKey = design ? `${design.id}:${design.floors.length}` : '';
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new floor list makes the old pick meaningless
  useEffect(() => setPicked(null), [floorsKey]);
  const origin = result?.origin;
  useEffect(() => {
    handle.current?.showContext(!shadowsOn);
    if (!scene) return;
    const { threeLayer, buildContextMeshes } = scene;
    threeLayer.setShadows(shadowsOn);
    if (!shadowsOn || !plot || !origin) {
      threeLayer.setGroup('context', []);
      setShadowError(undefined);
      return;
    }
    const build = () => {
      try {
        const meshes = buildContextMeshes(getBuildings().features, origin, SHADOW_RADIUS_M, plot);
        threeLayer.setGroup('context', meshes);
        setShadowError(undefined);
        if (TEST) (globalThis as Record<string, unknown>).__contextMeshes = meshes.length;
      } catch {
        // Keep the flat buildings on the map when the shadow buildings fail.
        threeLayer.setGroup('context', []);
        handle.current?.showContext(true);
        setShadowError(
          'Shadows could not be drawn for this plot. The flat buildings stay on the map.',
        );
      }
    };
    // Load the cells first, so shadows from buildings up to 400 m away are in place.
    let current = true;
    const unsubscribe = onBuildings(build);
    loadAround(plot, SHADOW_RADIUS_M)
      .catch(() => undefined)
      .then(() => current && build());
    return () => {
      current = false;
      unsubscribe();
    };
  }, [scene, shadowsOn, plot, origin]);
  const lng = plot ? plot.reduce((s, p) => s + p[0], 0) / plot.length : undefined;
  const lat = plot ? plot.reduce((s, p) => s + p[1], 0) / plot.length : undefined;
  useEffect(() => {
    if (!scene || !shadowsOn || lat === undefined || lng === undefined) return;
    const { azimuthRad, altitudeRad } = sunPosition(sunDate, lat, lng);
    scene.threeLayer.setSun(azimuthRad, altitudeRad);
  }, [scene, shadowsOn, sunDate, lat, lng]);
  useEffect(() => {
    if (!plot) {
      setBonuses({});
      setSelected(null);
    }
  }, [plot]);

  const showSample = (sample: SamplePlot) => {
    changeType(sample.buildingType);
    setWaterEdges([]);
    setWaterLost(false);
    edits.current = null;
    tilted.current = false;
    bearing.current = null;
    handle.current?.frame(sample.plot, null);
    handle.current?.setPlot(sample.plot);
  };
  // A sample tapped before the map is ready waits, with its building type, and opens then.
  const loadSample = (sample: SamplePlot) => {
    if (mapReady) showSample(sample);
    else queued.current = sample;
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the map becoming ready triggers it
  useEffect(() => {
    if (mapReady && queued.current) {
      showSample(queued.current);
      queued.current = null;
    }
  }, [mapReady]);

  const applyWhatIf = ({ apply }: WhatIf) => {
    if (apply.frontages && plot && site) {
      edits.current = deriveEdits(plot, site.detected, apply.frontages);
      setSite({ ...site, frontages: apply.frontages });
    }
    if (apply.bonuses)
      setBonuses((b) => ({
        ...b,
        ...Object.fromEntries(apply.bonuses!.map((x) => [x.id, x.amount])),
      }));
  };
  // Frame each new plot once, from its main road, when the road data is in.
  useEffect(() => {
    if (plot && result && site?.plot === plot && !tilted.current) {
      tilted.current = true;
      bearing.current = cameraBearing(plot, site.frontages, getBuildings().features);
      handle.current?.frame(plot, bearing.current, {
        sheet: SHEET[sheet],
        heightM: result.maxHeightM,
      });
    }
  }, [plot, result, site, sheet]);
  // A new sheet height changes the free map area, so frame the plot again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the sheet height triggers it
  useEffect(() => {
    if (plot && result && tilted.current)
      handle.current?.frame(plot, bearing.current, {
        sheet: SHEET[sheet],
        heightM: result.maxHeightM,
      });
  }, [sheet]);
  useEffect(() => {
    handle.current?.setRing(site?.platform?.geometry ?? null);
  }, [site?.platform]);
  useEffect(() => {
    handle.current?.hideUnder(plot);
  }, [plot]);
  useEffect(() => {
    handle.current?.showConstruction(construction);
  }, [construction]);

  return (
    <HoverContext.Provider value={setHover}>
      <WaterContext.Provider
        value={{
          edges: waterEdges,
          lost: waterLost,
          onChange: (next) => {
            if (next.length > waterEdges.length) setWaterLost(false);
            setWaterEdges(next);
          },
        }}
      >
        <main className="app">
          <MapView
            onPlot={changePlot}
            handle={handle}
            onReady={() => setMapReady(true)}
            highlight={describeHover(hover)}
          />
          <Panel
            result={result}
            busy={loading || computing}
            status={
              loading
                ? 'Loading zone and road data…'
                : computing
                  ? result
                    ? 'Updating designs…'
                    : 'Working out the rules…'
                  : null
            }
            onSheet={setSheet}
            onTab={setTab}
            error={error}
            onRetry={() => setAttempt((n) => n + 1)}
            site={{
              plot,
              buildingType,
              onBuildingType: changeType,
              zone: site?.zone ?? null,
              warning: site?.warning,
              noRoadData: site?.noRoadData ?? false,
              roadsFailed: site?.roadsFailed ?? false,
              railNote: site?.railNote,
              onRetry: () => setAttempt((n) => n + 1),
              mapReady,
              drawing,
              frontages: site?.frontages ?? [],
              onFrontages: (frontages) => {
                if (plot && site) edits.current = deriveEdits(plot, site.detected, frontages);
                setSite((s) => s && { ...s, frontages });
              },
              loading,
              error,
              tooMany,
              platform: site?.platform ?? null,
              construction,
              onConstruction: setConstruction,
              result,
              onDraw: () => {
                setDrawing(true);
                handle.current?.start();
              },
              onClear: () => {
                setDrawing(false);
                handle.current?.clear();
              },
              onSample: loadSample,
            }}
            envelope={{
              zone: site?.zone ?? null,
              kinds,
              onKinds: setKinds,
              shadows: {
                on: shadowsOn,
                onChange: setShadowsOn,
                date: sunDate,
                onDate: setSunDate,
                lat,
                lng,
                error: shadowError,
              },
            }}
            designs={{
              farLimit: Math.min((site?.zone?.far ?? 0) + (result?.bonusFar ?? 0), FAR_CAP.value),
              selected: design?.id ?? null,
              onSelect: (id) => {
                setSelected(id);
                setPicked(null);
              },
              onParam: (id, param, value) =>
                setDesignParams((p) => ({ ...p, [id]: { ...p[id], [param]: value } })),
              onApply: applyWhatIf,
              bonuses,
              onBonus: (id, amount) => setBonuses((b) => ({ ...b, [id]: amount })),
              onFailing,
              picked,
              onPick: setPicked,
            }}
          />
        </main>
      </WaterContext.Provider>
    </HoverContext.Provider>
  );
}
