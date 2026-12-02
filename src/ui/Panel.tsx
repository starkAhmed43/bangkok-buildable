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
  error?: string;
  onRetry: () => void;
}

function Sheet({ children }: { children: React.ReactNode }) {
  const [full, setFull] = useState(false);
  const start = useRef<number | null>(null);
  return (
    <aside className="panel" data-sheet={full ? 'full' : 'peek'}>
      <button
        type="button"
        className="sheet-handle"
        aria-label={full ? 'Show more map' : 'Show more panel'}
        aria-expanded={full}
        onPointerDown={(e) => {
          start.current = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          if (start.current === null) return;
          const dy = e.clientY - start.current;
          start.current = null;
          setFull(Math.abs(dy) < DRAG_PX ? (f) => !f : dy < 0);
        }}
        onClick={(e) => e.detail === 0 && setFull((f) => !f)}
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
      <Sheet>
        <header className="panel-head">
          <div>
            <h1>Bangkok Buildable</h1>
            <p>What you may build on a plot in Bangkok zone ย.10.</p>
          </div>
          {updating && <Spinner label="Updating…" />}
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
