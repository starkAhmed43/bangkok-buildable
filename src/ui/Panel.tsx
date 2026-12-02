import * as Tabs from '@radix-ui/react-tabs';
import * as Tooltip from '@radix-ui/react-tooltip';
import { Box, Building2, MapPin, Scale } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { EngineResult } from '../types';
import type { DesignsProps } from './DesignsTab';
import EnvelopeTab, { type EnvelopeProps } from './EnvelopeTab';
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
  site: SiteProps;
  envelope: Omit<EnvelopeProps, 'result'>;
  designs: Omit<DesignsProps, 'result'>;
  result: EngineResult | null;
  /** The site data or the engine is still working. */
  busy: boolean;
  /** One line that names the pending work, or null. */
  status: string | null;
  onSheet: (h: SheetHeight) => void;
  error?: string;
  onRetry: () => void;
}

const HEIGHTS = ['peek', 'middle', 'full'] as const;
export type SheetHeight = (typeof HEIGHTS)[number];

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
        aria-label={height === 'full' ? 'Show more map' : 'Show more panel'}
        aria-expanded={height !== 'peek'}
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
  error,
  onRetry,
}: PanelProps) {
  const waiting = busy && !result;
  const updating = busy && result !== null;
  const { plot } = site;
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
            <p>What you may build on a plot in Bangkok zone ย.10.</p>
          </div>
        </header>
        {error && <ErrorBlock message={error} onRetry={onRetry} />}
        <Tabs.Root defaultValue="site" className="tabs-root" ref={tabsRoot}>
          <Tabs.List className="tabs" aria-label="Panel sections">
            {TABS.map(({ id, label, Icon }) => (
              <Tabs.Trigger key={id} value={id} className="tab">
                <Icon size={16} aria-hidden />
                <span>{label}</span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {status && <Spinner label={status} className="status-chip" />}
          <Tabs.Content value="site" className="tab-body" data-updating={updating}>
            <SiteTab {...site} />
          </Tabs.Content>
          <Tabs.Content value="rules" className="tab-body" data-updating={updating}>
            {result ? (
              <RulesTab result={result} />
            ) : (
              noResult('Draw a plot to see the rules that apply to it.')
            )}
          </Tabs.Content>
          <Tabs.Content value="envelope" className="tab-body" data-updating={updating}>
            {result ? (
              <EnvelopeTab result={result} {...envelope} />
            ) : (
              noResult('Draw a plot to see the space the building may fill.')
            )}
          </Tabs.Content>
          <Tabs.Content value="designs" className="tab-body" data-updating={updating}>
            {result ? (
              <Suspense fallback={<Skeleton label="Loading designs…" />}>
                <DesignsTab result={result} {...designs} />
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
