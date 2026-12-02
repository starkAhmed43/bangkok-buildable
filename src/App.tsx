import { useCallback, useEffect, useRef, useState } from 'react';
import { getBuildings, loadAround, loadRoads, onBuildings } from './data/cells';
import { nearestPlatform, type Platform } from './data/rail';
import { lookupZone } from './data/zones';
import { runEngine } from './engine/client';
import { applyEdits, deriveEdits, type Edits } from './engine/edits';
import { detectFrontages } from './engine/frontage';
import { buildContextMeshes } from './map/context3d';
import { showDesign } from './map/designMesh';
import { PLANE_KINDS, type PlaneKind, showEnvelope } from './map/envelopeMesh';
import { bangkokAt, sunPosition } from './map/sun';
import { threeLayer } from './map/threeLayer';
import { FAR_CAP } from './rules/y10';
import type { BuildingType, EngineResult, LngLat, RoadFrontage, WhatIf, ZoneInfo } from './types';
import MapView, { type MapHandle } from './ui/MapView';
import Panel from './ui/Panel';

interface Site {
  zone: ZoneInfo | null;
  warning?: string;
  detected: RoadFrontage[];
  frontages: RoadFrontage[];
  platform: Platform | null;
  railNote?: string;
}

const SHADOW_RADIUS_M = 400;
const RAIL_FAILED = 'The rail data did not load, so the rail distance is unknown.';

export default function App() {
  const handle = useRef<MapHandle | null>(null);
  const [plot, setPlot] = useState<LngLat[] | null>(null);
  const [buildingType, setBuildingType] = useState<BuildingType>('condo');
  const [site, setSite] = useState<Site | null>(null);
  const [result, setResult] = useState<EngineResult | null>(null);
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const edits = useRef<Edits | null>(null);
  const tilted = useRef(false);
  const [kinds, setKinds] = useState<ReadonlySet<PlaneKind>>(new Set(PLANE_KINDS));
  const [construction, setConstruction] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [designParams, setDesignParams] = useState<Record<string, Record<string, number>>>({});
  const [bonuses, setBonuses] = useState<Record<string, number>>({});
  const [failing, setFailing] = useState<ReadonlySet<number>>(new Set());
  const [picked, setPicked] = useState<number | null>(null);
  const [shadowsOn, setShadowsOn] = useState(false);
  const [sunDate, setSunDate] = useState(() => bangkokAt(new Date(), 15));
  const changePlot = useCallback((ring: LngLat[] | null) => {
    setPlot(ring);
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
    setError(undefined);
    setResult(null);
    setSite(null);
    setLoading(plot !== null);
    if (!plot) {
      edits.current = null;
      tilted.current = false;
      return;
    }
    (async () => {
      const [found, roads, rail] = await Promise.all([
        lookupZone(plot),
        loadRoads(plot),
        nearestPlatform(plot).then(
          (platform) => ({ platform, railNote: undefined }),
          () => ({ platform: null, railNote: RAIL_FAILED }),
        ),
      ]);
      if (!current) return;
      const detected = detectFrontages(plot, roads);
      const frontages = edits.current ? applyEdits(edits.current, detected, plot) : detected;
      edits.current = deriveEdits(plot, detected, frontages);
      setSite({ zone: found.zone, warning: found.warning, detected, frontages, ...rail });
      setLoading(false);
    })().catch((e) => {
      if (!current) return;
      setError(String(e?.message ?? e));
      setLoading(false);
    });
    return () => {
      current = false;
    };
  }, [plot, attempt]);

  useEffect(() => {
    if (!plot || !site?.zone) return;
    let current = true;
    runEngine({
      plot,
      zone: site.zone,
      buildingType,
      frontages: site.frontages,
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
      })
      .catch((e) => current && setError(String(e?.message ?? e)));
    return () => {
      current = false;
    };
  }, [plot, site, buildingType, bonuses, designParams]);

  const design = result?.designs.find((d) => d.id === selected) ?? result?.designs[0] ?? null;
  useEffect(() => {
    showEnvelope(result, kinds, design !== null);
  }, [result, kinds, design]);
  useEffect(() => {
    showDesign(design, failing, picked);
  }, [design, failing, picked]);
  const floorsKey = design ? `${design.id}:${design.floors.length}` : '';
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new floor list makes the old pick meaningless
  useEffect(() => setPicked(null), [floorsKey]);
  const origin = result?.origin;
  useEffect(() => {
    handle.current?.showContext(!shadowsOn);
    threeLayer.setShadows(shadowsOn);
    if (!shadowsOn || !plot || !origin) {
      threeLayer.setGroup('context', []);
      return;
    }
    const build = () =>
      threeLayer.setGroup(
        'context',
        buildContextMeshes(getBuildings().features, origin, SHADOW_RADIUS_M, plot),
      );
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
  }, [shadowsOn, plot, origin]);
  const lng = plot ? plot.reduce((s, p) => s + p[0], 0) / plot.length : undefined;
  const lat = plot ? plot.reduce((s, p) => s + p[1], 0) / plot.length : undefined;
  useEffect(() => {
    if (!shadowsOn || lat === undefined || lng === undefined) return;
    const { azimuthRad, altitudeRad } = sunPosition(sunDate, lat, lng);
    threeLayer.setSun(azimuthRad, altitudeRad);
  }, [shadowsOn, sunDate, lat, lng]);
  useEffect(() => {
    if (!plot) {
      setBonuses({});
      setSelected(null);
    }
  }, [plot]);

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
  useEffect(() => {
    if (result && !tilted.current) {
      tilted.current = true;
      handle.current?.tilt(result.origin);
    }
  }, [result]);
  useEffect(() => {
    handle.current?.setRing(site?.platform?.geometry ?? null);
  }, [site?.platform]);
  useEffect(() => {
    handle.current?.showConstruction(construction);
  }, [construction]);

  return (
    <div className="app">
      <MapView onPlot={changePlot} handle={handle} />
      <Panel
        plot={plot}
        buildingType={buildingType}
        onBuildingType={changeType}
        zone={site?.zone ?? null}
        warning={site?.warning}
        frontages={site?.frontages ?? []}
        onFrontages={(frontages) => {
          if (plot && site) edits.current = deriveEdits(plot, site.detected, frontages);
          setSite((s) => s && { ...s, frontages });
        }}
        onHover={(edge) =>
          handle.current?.highlight(
            plot && edge !== null ? [plot[edge], plot[(edge + 1) % plot.length]] : null,
          )
        }
        loading={loading}
        platform={site?.platform ?? null}
        construction={construction}
        onConstruction={setConstruction}
        kinds={kinds}
        onKinds={setKinds}
        result={result}
        error={error}
        shadows={{
          on: shadowsOn,
          onChange: setShadowsOn,
          date: sunDate,
          onDate: setSunDate,
          lat,
          lng,
        }}
        designs={{
          result,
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
        onDraw={() => handle.current?.start()}
        onClear={() => handle.current?.clear()}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    </div>
  );
}
