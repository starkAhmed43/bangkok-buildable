import { useState } from 'react';
import type { BuildingType, EngineResult, LngLat, ZoneInfo } from '../types';

const TYPES: [BuildingType, string][] = [
  ['condo', 'Condominium / apartment'],
  ['hotel', 'Hotel'],
  ['office', 'Office'],
  ['retail', 'Retail / commercial'],
  ['mixed', 'Mixed use'],
  ['detached', 'Detached house'],
  ['townhouse', 'Townhouse'],
  ['shophouse', 'Shophouse'],
];

const ZONE_NAMES: Record<string, string> = { 'ย.10': 'high-density residential' };

const TABS = [
  { id: 'site', label: 'Site' },
  {
    id: 'rules',
    label: 'Rules',
    text: 'The rules that apply to the plot appear here, with clauses.',
  },
  { id: 'envelope', label: 'Envelope', text: 'The 3D space the building may fill appears here.' },
  { id: 'designs', label: 'Designs', text: 'Concept designs and their checks appear here.' },
];

const num = (n: number, digits = 0) => n.toLocaleString('en-US', { maximumFractionDigits: digits });

interface Props {
  plot: LngLat[] | null;
  buildingType: BuildingType;
  onBuildingType: (t: BuildingType) => void;
  zone: ZoneInfo | null;
  warning?: string;
  result: EngineResult | null;
  error?: string;
  onDraw: () => void;
  onClear: () => void;
  onRetry: () => void;
}

function Site({
  plot,
  buildingType,
  onBuildingType,
  zone,
  warning,
  result,
  error,
  onDraw,
  onClear,
  onRetry,
}: Props) {
  return (
    <>
      <label className="field">
        Building type
        <select
          value={buildingType}
          onChange={(e) => onBuildingType(e.target.value as BuildingType)}
        >
          {TYPES.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="actions">
        <button onClick={onDraw}>{plot ? 'Draw again' : 'Draw plot'}</button>
        {plot && <button onClick={onClear}>Clear</button>}
      </div>
      {!plot && (
        <p>Click Draw plot. Click each corner on the map. Click the last corner again to finish.</p>
      )}
      {plot && !zone && !error && <p>This plot is outside the zoning map.</p>}
      {error && (
        <p className="error">
          {error} <button onClick={onRetry}>Try again</button>
        </p>
      )}
      {warning && <p className="warn">{warning}</p>}
      {zone && (
        <p className="zone">
          Zone {zone.zone}
          {ZONE_NAMES[zone.zone] && `, ${ZONE_NAMES[zone.zone]}`}
        </p>
      )}
      {zone && result && (
        <>
          <dl className="facts">
            <dt>Plot area</dt>
            <dd>
              {num(result.plotAreaM2)} m² ({result.plotRai.rai}-{result.plotRai.ngan}-
              {num(result.plotRai.wah, 1)} rai-ngan-wah)
            </dd>
            <dt>FAR limit</dt>
            <dd>{zone.far}</dd>
            <dt>Max floor area</dt>
            <dd>{num(result.maxFloorAreaM2)} m²</dd>
            <dt>Min open space</dt>
            <dd>{num(result.minOpenSpaceM2)} m²</dd>
            <dt>FAR block</dt>
            <dd>
              {result.maxFloors} floors, {num(result.maxHeightM, 1)} m high
            </dd>
          </dl>
          <h3>Checks</h3>
          <ul className="checks">
            {result.checks.map((c) => (
              <li key={c.id} className="check" data-pass={c.pass}>
                <span className="mark">{c.pass ? 'Pass' : 'Fail'}</span>
                <span className="label">{c.label}</span>
                <span className="value">
                  {num(c.value, 2)} / {num(c.limit, 2)} {c.unit}
                </span>
                <span className="clause">{c.clause}</span>
                {c.note && <span className="note">{c.note}</span>}
              </li>
            ))}
          </ul>
          {result.notes.map((n, i) => (
            <p key={i} className="note">
              {n}
            </p>
          ))}
        </>
      )}
    </>
  );
}

export default function Panel(props: Props) {
  const [active, setActive] = useState('site');
  const tab = TABS.find((t) => t.id === active)!;
  return (
    <aside className="panel">
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === active}
            className={t.id === active ? 'tab active' : 'tab'}
            onClick={() => setActive(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="tab-body" role="tabpanel">
        {active === 'site' ? <Site {...props} /> : <p>{tab.text}</p>}
      </div>
    </aside>
  );
}
