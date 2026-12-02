import * as Tabs from '@radix-ui/react-tabs';
import type { Platform } from '../data/rail';
import type { PlaneKind } from '../map/envelopeMesh';
import type { BuildingType, EngineResult, LngLat, RoadFrontage, ZoneInfo } from '../types';
import DesignsTab, { type DesignsProps } from './DesignsTab';
import EnvelopeTab from './EnvelopeTab';
import Frontages from './Frontages';
import { num } from './format';
import RulesTab from './RulesTab';
import type { ShadowProps } from './ShadowControls';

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
  { id: 'rules', label: 'Rules' },
  { id: 'envelope', label: 'Envelope' },
  { id: 'designs', label: 'Designs' },
];

interface Props {
  plot: LngLat[] | null;
  buildingType: BuildingType;
  onBuildingType: (t: BuildingType) => void;
  zone: ZoneInfo | null;
  warning?: string;
  frontages: RoadFrontage[];
  onFrontages: (next: RoadFrontage[]) => void;
  onHover: (edge: number | null) => void;
  loading: boolean;
  platform: Platform | null;
  construction: boolean;
  onConstruction: (on: boolean) => void;
  kinds: ReadonlySet<PlaneKind>;
  onKinds: (next: ReadonlySet<PlaneKind>) => void;
  result: EngineResult | null;
  error?: string;
  onDraw: () => void;
  onClear: () => void;
  onRetry: () => void;
  designs: DesignsProps;
  shadows: ShadowProps;
}

function Site({
  plot,
  buildingType,
  onBuildingType,
  zone,
  warning,
  frontages,
  onFrontages,
  onHover,
  loading,
  platform,
  construction,
  onConstruction,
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
      {plot && !zone && !error && (
        <p>{loading ? 'Loading zone and road data…' : 'This plot is outside the zoning map.'}</p>
      )}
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
      {plot && zone && (
        <>
          <Frontages
            edgeCount={plot.length}
            frontages={frontages}
            onChange={onFrontages}
            onHover={onHover}
          />
          {platform && (
            <p>
              Nearest open rail platform: {platform.name ?? 'unnamed'}, {num(platform.distanceM)} m
              from the plot. The red ring is 500 m wide from the platform.
            </p>
          )}
        </>
      )}
      <label className="toggle">
        <input
          type="checkbox"
          checked={construction}
          onChange={(e) => onConstruction(e.target.checked)}
        />
        Show rail lines under construction
      </label>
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
  return (
    <aside className="panel">
      <Tabs.Root defaultValue="site" className="tabs-root">
        <Tabs.List className="tabs">
          {TABS.map((t) => (
            <Tabs.Trigger key={t.id} value={t.id} className="tab">
              {t.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value="site" className="tab-body">
          <Site {...props} />
        </Tabs.Content>
        <Tabs.Content value="rules" className="tab-body">
          <RulesTab result={props.result} />
        </Tabs.Content>
        <Tabs.Content value="envelope" className="tab-body">
          <EnvelopeTab
            result={props.result}
            zone={props.zone}
            kinds={props.kinds}
            onKinds={props.onKinds}
            shadows={props.shadows}
          />
        </Tabs.Content>
        <Tabs.Content value="designs" className="tab-body">
          <DesignsTab {...props.designs} />
        </Tabs.Content>
      </Tabs.Root>
    </aside>
  );
}
