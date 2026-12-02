import { useEffect, useRef, useState } from 'react';
import { lookupZone } from './data/zones';
import { runEngine } from './engine/client';
import { showEnvelope } from './map/envelopeMesh';
import type { BuildingType, EngineResult, LngLat, ZoneInfo } from './types';
import MapView, { type MapHandle } from './ui/MapView';
import Panel from './ui/Panel';

export default function App() {
  const handle = useRef<MapHandle | null>(null);
  const [plot, setPlot] = useState<LngLat[] | null>(null);
  const [buildingType, setBuildingType] = useState<BuildingType>('condo');
  const [zone, setZone] = useState<ZoneInfo | null>(null);
  const [warning, setWarning] = useState<string>();
  const [result, setResult] = useState<EngineResult | null>(null);
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt reruns the lookup after an error
  useEffect(() => {
    let current = true;
    setError(undefined);
    setResult(null);
    if (!plot) {
      setZone(null);
      setWarning(undefined);
      return;
    }
    (async () => {
      const found = await lookupZone(plot);
      if (!current) return;
      setZone(found.zone);
      setWarning(found.warning);
      if (!found.zone) return;
      const next = await runEngine({ plot, zone: found.zone, buildingType });
      if (current && next) setResult(next);
    })().catch((e) => {
      if (current) setError(String(e?.message ?? e));
    });
    return () => {
      current = false;
    };
  }, [plot, buildingType, attempt]);

  useEffect(() => {
    showEnvelope(result);
    if (result) handle.current?.tilt(result.origin);
  }, [result]);

  return (
    <div className="app">
      <MapView onPlot={setPlot} handle={handle} />
      <Panel
        plot={plot}
        buildingType={buildingType}
        onBuildingType={setBuildingType}
        zone={zone}
        warning={warning}
        result={result}
        error={error}
        onDraw={() => handle.current?.start()}
        onClear={() => handle.current?.clear()}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    </div>
  );
}
