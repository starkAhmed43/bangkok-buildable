import { useEffect, useRef, useState } from 'react';
import { loadRoads } from './data/cells';
import { nearestPlatform, type Platform } from './data/rail';
import { lookupZone } from './data/zones';
import { runEngine } from './engine/client';
import { applyEdits, deriveEdits, type Edits } from './engine/edits';
import { detectFrontages } from './engine/frontage';
import { PLANE_KINDS, type PlaneKind, showEnvelope } from './map/envelopeMesh';
import type { BuildingType, EngineResult, LngLat, RoadFrontage, ZoneInfo } from './types';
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
  }, [plot, site, buildingType]);

  useEffect(() => {
    showEnvelope(result, kinds);
  }, [result, kinds]);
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
      <MapView onPlot={setPlot} handle={handle} />
      <Panel
        plot={plot}
        buildingType={buildingType}
        onBuildingType={setBuildingType}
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
        onDraw={() => handle.current?.start()}
        onClear={() => handle.current?.clear()}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    </div>
  );
}
