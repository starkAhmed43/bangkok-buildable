import * as Tabs from '@radix-ui/react-tabs';
import * as Tooltip from '@radix-ui/react-tooltip';
import { Box, Building2, MapPin, Scale, TriangleAlert } from 'lucide-react';
import { lazy, Suspense, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Ordinance } from '../data/ordinances';
import type { EngineResult } from '../types';
import type { DesignsProps } from './DesignsTab';
import EnvelopeTab, { type EnvelopeProps } from './EnvelopeTab';
import { count, num } from './format';
import { HoverContext } from './hover';
import { ErrorBlock, Placeholder, Skeleton, Spinner } from './parts';
import RulesTab from './RulesTab';
import SiteTab, { type SiteProps } from './SiteTab';

const loadDesigns = () => import('./DesignsTab');
const DesignsTab = lazy(loadDesigns);

const TABS = [
  { id: 'site', label: 'Site', Icon: MapPin },
  { id: 'rules', label: 'Rules', Icon: Scale },
  { id: 'envelope', label: 'Envelope', Icon: Box },
  { id: 'designs', label: 'Designs', Icon: Building2 },
];
const DRAG_PX = 24;

export interface PanelProps {
  site: Omit<SiteProps, 'focusResult'>;
  envelope: Omit<EnvelopeProps, 'result'>;
  designs: Omit<DesignsProps, 'result'>;
  result: EngineResult | null;
  /** The site data or the engine is still working. */
  busy: boolean;
  /** One line that names the pending work, or null. */
  status: string | null;
  onSheet: (h: SheetHeight) => void;
  /** The id of the tab that became active. */
  onTab: (tab: string) => void;
  error?: string;
  onRetry: () => void;
}

type Ordinances = { list: Ordinance[]; failed: boolean };
const NO_ORDINANCES: Ordinances = { list: [], failed: false };

const HEIGHTS = ['peek', 'middle', 'full'] as const;
export type SheetHeight = (typeof HEIGHTS)[number];
const HEIGHT_NAME: Record<SheetHeight, string> = { peek: 'low', middle: 'half', full: 'full' };

/** One short line for a screen reader: the envelope and the best passing design. */
function summaryOf(result: EngineResult): string {
  if (result.envelope.length === 0) return 'No building space on this plot.';
  const best = result.designs
    .filter((d) => d.pass)
    .sort((a, b) => b.metrics.gfaM2 - a.metrics.gfaM2)[0];
  const env = `Envelope: ${count(result.maxFloors, 'floor')}, ${num(result.maxHeightM, 1)} m.`;
  return best
    ? `${env} Best passing design: ${best.name}, ${num(best.metrics.gfaM2)} m².`
    : `${env} No design passes all checks.`;
}

/** The phone sheet. Drag the handle up or down, or tap it, to change the height. */
function Sheet({
  children,
  onHeight,
}: {
  children: React.ReactNode;
  onHeight: (h: SheetHeight) => void;
}) {
  const [height, setHeight] = useState<SheetHeight>('peek');
  const start = useRef<number | null>(null);
  const move = (step: number) =>
    setHeight((h) => HEIGHTS[(HEIGHTS.indexOf(h) + step + HEIGHTS.length) % HEIGHTS.length]);
  const clamp = (step: number) =>
    setHeight((h) => HEIGHTS[Math.min(2, Math.max(0, HEIGHTS.indexOf(h) + step))]);
  useEffect(() => onHeight(height), [height, onHeight]);
  return (
    <aside className="panel" data-sheet={height}>
      <button
        type="button"
        className="sheet-handle"
        aria-label={`Panel height: ${HEIGHT_NAME[height]}. Change to ${HEIGHT_NAME[HEIGHTS[(HEIGHTS.indexOf(height) + 1) % HEIGHTS.length]]}.`}
        onPointerDown={(e) => {
          start.current = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          if (start.current === null) return;
          const dy = e.clientY - start.current;
          start.current = null;
          if (Math.abs(dy) < DRAG_PX) move(1);
          else clamp(dy < 0 ? 1 : -1);
        }}
        onClick={(e) => e.detail === 0 && move(1)}
      >
        <span aria-hidden />
      </button>
      {children}
    </aside>
  );
}

export default function Panel({
  site,
  envelope,
  designs,
  result,
  busy,
  status,
  onSheet,
  onTab,
  error,
  onRetry,
}: PanelProps) {
  const waiting = busy && !result;
  const updating = busy && result !== null;
  const [tab, setTab] = useState('site');
  const setHover = useContext(HoverContext);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusResult = useCallback(() => heading.current?.focus(), []);
  const siteProps = {
    ...site,
    focusResult,
    onSample: (sample: Parameters<typeof site.onSample>[0]) => {
      site.onSample(sample);
      focusResult();
    },
  };
  const designProps = {
    ...designs,
    onApply: (w: Parameters<typeof designs.onApply>[0]) => {
      designs.onApply(w);
      focusResult();
    },
  };
  const { plot } = site;
  const preview = site.zone !== null && site.zone.zone !== 'ย.10';
  // The ordinance code and data load on demand (turf is in a shared lazy chunk). The last answer stays until the next one comes, so the callout does not flicker.
  const [ordinances, setOrdinances] = useState(NO_ORDINANCES);
  useEffect(() => {
    if (!plot) {
      setOrdinances(NO_ORDINANCES);
      return;
    }
    let stale = false;
    import('../data/ordinances')
      .then((m) => m.ordinancesAt(plot))
      .then(
        (list) => !stale && setOrdinances({ list, failed: false }),
        () => !stale && setOrdinances({ list: [], failed: true }),
      );
    return () => {
      stale = true;
    };
  }, [plot]);
  const controls = ordinances.list.filter((o) => !o.retail);
  const retail =
    ordinances.list.some((o) => o.retail) &&
    (site.buildingType === 'retail' || site.buildingType === 'mixed');
  const live = status ?? (result ? summaryOf(result) : '');
  const noResult = (text: string) => (
    <Placeholder
      waiting={waiting}
      text={plot ? 'No result for this plot. See the Site tab.' : text}
    />
  );
  // A new plot shows its tab from the top, not from where the last content was scrolled.
  const tabsRoot = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect runs when the plot changes
  useEffect(() => {
    tabsRoot.current?.querySelector('.tab-body')?.scrollTo({ top: 0 });
  }, [plot]);
  // Fetch the Designs code once a result exists, so the tab opens without a wait.
  useEffect(() => {
    if (result) loadDesigns();
  }, [result]);
  return (
    <Tooltip.Provider delayDuration={150}>
      <Sheet onHeight={onSheet}>
        <header className="panel-head">
          <div>
            <h1>Bangkok Buildable</h1>
            <p>What you may build on a plot in Bangkok zone&nbsp;ย.10.</p>
          </div>
        </header>
        <h2 ref={heading} tabIndex={-1} className="sr-only">
          Plot results
        </h2>
        <div role="status" className="sr-only">
          {live}
        </div>
        {error && <ErrorBlock message={error} onRetry={onRetry} />}
        <Tabs.Root
          value={tab}
          onValueChange={(next) => {
            setHover(null);
            setTab(next);
            onTab(next);
          }}
          className="tabs-root"
          ref={tabsRoot}
        >
          <Tabs.List className="tabs" aria-label="Panel sections">
            {TABS.map(({ id, label, Icon }) => (
              <Tabs.Trigger key={id} value={id} className="tab">
                <Icon size={16} aria-hidden />
                <span>{label}</span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {preview && (
            <p className="callout warn preview">
              <TriangleAlert size={16} aria-hidden /> Preview only. Only zone ย.10 is checked.
            </p>
          )}
          {controls.map((o) => (
            <p key={o.code} className="callout warn preview">
              <TriangleAlert size={16} aria-hidden />
              <span>
                Special control area: {o.name} ordinance, B.E. {o.year} (
                <span lang="th">{o.thai}</span>). This area may have its own height or use limits.
                The tool does not check them. Check with the BMA.
              </span>
            </p>
          ))}
          {retail && (
            <p className="callout warn preview">
              <TriangleAlert size={16} aria-hidden /> The 2548 Bangkok ordinance on retail and
              wholesale buildings may limit this building. The tool does not check it.
            </p>
          )}
          {ordinances.failed && (
            <p className="note ordinance-note">
              The special control area data did not load. The tool does not check these areas. Check
              with the BMA.
            </p>
          )}
          {status && <Spinner label={status} className="status-chip" />}
          <Tabs.Content value="site" className="tab-body" data-updating={updating}>
            <SiteTab {...siteProps} />
          </Tabs.Content>
          <Tabs.Content value="rules" className="tab-body" data-updating={updating}>
            {result ? (
              <RulesTab result={result} />
            ) : (
              noResult('Draw a plot to see the rules that apply to it.')
            )}
          </Tabs.Content>
          {/* The envelope tab stays mounted, so Play a day keeps running on other tabs. */}
          <Tabs.Content
            value="envelope"
            forceMount
            hidden={tab !== 'envelope'}
            className="tab-body"
            data-updating={updating}
          >
            {result ? (
              <EnvelopeTab result={result} {...envelope} />
            ) : (
              noResult('Draw a plot to see the space the building may fill.')
            )}
          </Tabs.Content>
          <Tabs.Content value="designs" className="tab-body" data-updating={updating}>
            {result ? (
              <Suspense fallback={<Skeleton label="Loading designs…" />}>
                <DesignsTab result={result} {...designProps} />
              </Suspense>
            ) : (
              noResult('Draw a plot to see concept designs and their checks.')
            )}
          </Tabs.Content>
        </Tabs.Root>
      </Sheet>
    </Tooltip.Provider>
  );
}
