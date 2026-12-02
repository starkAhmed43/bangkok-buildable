import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDown, Pencil, Trash2, TriangleAlert } from 'lucide-react';
import type { Platform } from '../data/rail';
import { SAMPLE_PLOTS, type SamplePlot } from '../data/samples';
import { MAX_VERTICES } from '../engine/plot';
import type { BuildingType, EngineResult, LngLat, RoadFrontage, ZoneInfo } from '../types';
import AboutData from './AboutData';
import CheckList from './CheckList';
import Frontages from './Frontages';
import { num } from './format';
import { FAR_HINT } from './glossary';
import { Facts, Qty, Section, Skeleton } from './parts';

export const TYPES: [BuildingType, string][] = [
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

export interface SiteProps {
  plot: LngLat[] | null;
  buildingType: BuildingType;
  onBuildingType: (t: BuildingType) => void;
  zone: ZoneInfo | null;
  warning?: string;
  noRoadData: boolean;
  tooMany?: number;
  frontages: RoadFrontage[];
  onFrontages: (next: RoadFrontage[]) => void;
  onHover: (edge: number | null) => void;
  loading: boolean;
  error?: string;
  platform: Platform | null;
  construction: boolean;
  onConstruction: (on: boolean) => void;
  result: EngineResult | null;
  onDraw: () => void;
  onClear: () => void;
  onSample: (s: SamplePlot) => void;
}

function Samples({ onSample, open }: Pick<SiteProps, 'onSample'> & { open: boolean }) {
  const list = (
    <ul className="samples">
      {SAMPLE_PLOTS.map((s) => (
        <li key={s.id}>
          <button type="button" className="sample" onClick={() => onSample(s)}>
            <span className="sample-name">{s.name}</span>
            <span className="sample-note">{s.description}</span>
          </button>
        </li>
      ))}
    </ul>
  );
  if (open) return <Section title="Sample plots">{list}</Section>;
  return (
    <Collapsible.Root className="collapse">
      <Collapsible.Trigger className="collapse-trigger">
        <ChevronDown size={14} aria-hidden /> Try a sample plot
      </Collapsible.Trigger>
      <Collapsible.Content>{list}</Collapsible.Content>
    </Collapsible.Root>
  );
}

export default function SiteTab(p: SiteProps) {
  const { plot, zone, result, loading } = p;
  return (
    <>
      {!plot && (
        <div className="intro">
          <h2>Start with a plot</h2>
          <p>
            This tool shows the rules, the space a building may fill and concept designs for a plot
            in Bangkok zone ย.10. Draw your plot on the map, or load a sample.
          </p>
        </div>
      )}
      <label className="field">
        Building type
        <select
          value={p.buildingType}
          onChange={(e) => p.onBuildingType(e.target.value as BuildingType)}
        >
          {TYPES.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="actions">
        <button type="button" className="primary" onClick={p.onDraw}>
          <Pencil size={16} aria-hidden /> {plot ? 'Draw again' : 'Draw plot'}
        </button>
        {plot && (
          <button type="button" onClick={p.onClear}>
            <Trash2 size={16} aria-hidden /> Clear
          </button>
        )}
      </div>
      {!plot && (
        <p className="hint-text">
          Click each corner on the map. Click the last corner again to finish.
        </p>
      )}
      {p.tooMany && (
        <p className="callout warn">
          <TriangleAlert size={16} aria-hidden /> This plot has too many corners ({p.tooMany}). Draw
          it with {MAX_VERTICES} or fewer.
        </p>
      )}
      <Samples onSample={p.onSample} open={!plot} />
      {plot &&
        !zone &&
        !p.error &&
        (loading ? (
          <Skeleton label="Loading zone and road data…" />
        ) : (
          <p className="callout warn">This plot is outside the zoning map.</p>
        ))}
      {p.warning && (
        <p className="callout warn">
          <TriangleAlert size={16} aria-hidden /> {p.warning}
        </p>
      )}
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
            frontages={p.frontages}
            onChange={p.onFrontages}
            onHover={p.onHover}
            noRoadData={p.noRoadData}
          />
          {p.platform && (
            <p className="note">
              The nearest open rail stop is {p.platform.name ?? 'a rail platform'},{' '}
              <Qty value={p.platform.distanceM} unit="m" /> from the plot. The red ring is 500 m
              wide from the platform.
            </p>
          )}
        </>
      )}
      <label className="toggle">
        <input
          type="checkbox"
          checked={p.construction}
          onChange={(e) => p.onConstruction(e.target.checked)}
        />
        Show rail lines under construction
      </label>
      {zone && result && (
        <>
          <Section title="Plot and limits">
            <Facts
              rows={[
                [
                  'Plot area',
                  <>
                    <Qty value={result.plotAreaM2} unit="m²" />
                    <span className="unit">
                      {' '}
                      ({result.plotRai.rai}-{result.plotRai.ngan}-{num(result.plotRai.wah, 1)}{' '}
                      rai-ngan-wah)
                    </span>
                  </>,
                ],
                ['FAR limit', <Qty key="far" value={zone.far} digits={1} />, FAR_HINT],
                ['Max floor area', <Qty key="gfa" value={result.maxFloorAreaM2} unit="m²" />],
                ['Min open space', <Qty key="os" value={result.minOpenSpaceM2} unit="m²" />],
                [
                  'FAR block',
                  <>
                    {result.maxFloors} floors, <Qty value={result.maxHeightM} unit="m" digits={1} />{' '}
                    high
                  </>,
                ],
              ]}
            />
          </Section>
          <Section title="Checks">
            <CheckList checks={result.checks} />
          </Section>
          {result.notes.length > 0 && (
            <Collapsible.Root className="collapse">
              <Collapsible.Trigger className="collapse-trigger">
                <ChevronDown size={14} aria-hidden /> Notes and assumptions ({result.notes.length})
              </Collapsible.Trigger>
              <Collapsible.Content>
                {result.notes.map((n, i) => (
                  <p key={i} className="note">
                    {n}
                  </p>
                ))}
              </Collapsible.Content>
            </Collapsible.Root>
          )}
        </>
      )}
      <AboutData />
    </>
  );
}
