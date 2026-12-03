import * as Collapsible from '@radix-ui/react-collapsible';
import * as Slider from '@radix-ui/react-slider';
import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Design, DesignParam, EngineResult, WhatIf } from '../types';
import BindingCard from './BindingCard';
import BonusPanel from './BonusPanel';
import CheckList from './CheckList';
import { count, num } from './format';
import { Badge, Qty, Section } from './parts';
import { BRAND, USE_KINDS, USE_STYLE } from './tokens';
import { useDebounced } from './useDebounced';

const DEBOUNCE_MS = 150;

export interface DesignsProps {
  result: EngineResult;
  farLimit: number;
  selected: string | null;
  onSelect: (id: string) => void;
  onParam: (designId: string, paramId: string, value: number) => void;
  onApply: (w: WhatIf) => void;
  bonuses: Record<string, number>;
  onBonus: (id: string, amount: number) => void;
  onFailing: (floors: number[]) => void;
  picked: number | null;
  onPick: (floor: number | null) => void;
}

function SliderRow({ p, onChange }: { p: DesignParam; onChange: (v: number) => void }) {
  const [value, setValue] = useDebounced(p.value, DEBOUNCE_MS, onChange);
  return (
    <div className="slider-row">
      <span>{p.label}</span>
      <output>
        <Qty value={value} unit={p.unit} digits={2} />
      </output>
      <Slider.Root
        className="slider"
        min={p.min}
        max={p.max}
        step={p.step}
        value={[value]}
        onValueChange={([v]) => setValue(v)}
      >
        <Slider.Track className="slider-track">
          <Slider.Range className="slider-range" />
        </Slider.Track>
        <Slider.Thumb
          className="slider-thumb"
          aria-label={p.label}
          aria-valuetext={`${num(value, 2)}${p.unit ? ` ${p.unit}` : ''}`}
        />
      </Slider.Root>
    </div>
  );
}

const basements = (d: Design) => d.floors.filter((f) => f.z1 <= 0).length;
const floorName = (d: Design, i: number) => {
  const b = basements(d);
  return i < b ? `B${b - i}` : `${i - b + 1}`;
};

function Floors({
  design,
  picked,
  onPick,
}: {
  design: Design;
  picked: number | null;
  onPick: (floor: number | null) => void;
}) {
  const below = basements(design);
  const label = `Floors (${design.floors.length - below} above ground${below > 0 ? `, ${count(below, 'basement')}` : ''})`;
  return (
    <Collapsible.Root className="collapse">
      <Collapsible.Trigger className="collapse-trigger">
        <ChevronDown size={14} aria-hidden /> {label}
      </Collapsible.Trigger>
      <Collapsible.Content>
        <ul className="floor-list" onMouseLeave={() => onPick(null)}>
          {design.floors.map((fl, i) => (
            <li key={i} data-picked={picked === i}>
              <button
                type="button"
                onMouseEnter={() => onPick(i)}
                onFocus={() => onPick(i)}
                onBlur={() => onPick(null)}
              >
                <span className="swatch" style={{ background: USE_STYLE[fl.use].color }} />
                <span>Floor {floorName(design, i)}</span>
                <span className="unit">{USE_STYLE[fl.use].label}</span>
                <Qty value={fl.areaM2} unit="m²" />
              </button>
            </li>
          ))}
        </ul>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

function Card({
  d,
  farLimit,
  active,
  onSelect,
}: {
  d: Design;
  farLimit: number;
  active: boolean;
  onSelect: () => void;
}) {
  const m = d.metrics;
  return (
    <button type="button" className="design-head" aria-pressed={active} onClick={onSelect}>
      <span className="design-name">{d.name}</span>
      <Badge pass={d.pass} />
      <span className="design-summary">{d.summary}</span>
      <span className="design-stats">
        <span>
          GFA <Qty value={m.gfaM2} unit="m²" />
        </span>
        <span>
          {count(m.floors, 'floor')}, <Qty value={m.heightM} unit="m" digits={1} />
        </span>
        {m.units !== null && <span>{count(m.units, 'unit')}</span>}
        <span>
          FAR <Qty value={m.far} digits={2} />
          <span className="unit"> of {num(farLimit, 2)}</span>
        </span>
        <span>
          Parking: {num(m.parkingProvided)} provided, {num(m.parkingRequired)} needed
        </span>
      </span>
    </button>
  );
}

function Checklist({
  design,
  onFailing,
}: {
  design: Design;
  onFailing: (floors: number[]) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const id = hover ?? pin;
  // With no row chosen, every failing floor shows. A chosen row shows only its own floors.
  const floors = id
    ? (design.checks.find((c) => c.id === id)?.failFloors ?? [])
    : [...new Set(design.checks.filter((c) => !c.pass).flatMap((c) => c.failFloors))];
  const key = floors.join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: key stands for floors
  useEffect(() => onFailing(floors), [key, onFailing]);
  useEffect(() => () => onFailing([]), [onFailing]);
  return (
    <CheckList
      checks={design.checks}
      bindingId={design.bindingCheckId}
      activeId={id}
      onHover={setHover}
      onToggle={(c) => setPin((p) => (p === c ? null : c))}
    />
  );
}

export default function DesignsTab({
  result,
  farLimit,
  selected,
  onSelect,
  onParam,
  onApply,
  bonuses,
  onBonus,
  onFailing,
  picked,
  onPick,
}: DesignsProps) {
  if (result.designs.length === 0)
    return <p className="empty-note">No concept design fits this plot.</p>;
  const design = result.designs.find((d) => d.id === selected) ?? result.designs[0];
  return (
    <>
      <BindingCard result={result} onApply={onApply} />
      <ul className="designs">
        {result.designs.map((d) => (
          <li key={d.id} className="design-card" data-active={d.id === design.id}>
            <Card
              d={d}
              farLimit={farLimit}
              active={d.id === design.id}
              onSelect={() => onSelect(d.id)}
            />
            {d.id === design.id && (
              <div className="design-body">
                {d.params.map((p) => (
                  <SliderRow key={p.id} p={p} onChange={(v) => onParam(d.id, p.id, v)} />
                ))}
                <Floors design={d} picked={picked} onPick={onPick} />
              </div>
            )}
          </li>
        ))}
      </ul>
      <ul className="use-legend" aria-label="Colour legend">
        {USE_KINDS.map((k) => (
          <li key={k}>
            <span className="swatch" style={{ background: USE_STYLE[k].color }} />
            {USE_STYLE[k].label}
          </li>
        ))}
        <li>
          <span className="swatch" style={{ background: BRAND.core }} />
          Core
        </li>
        <li>
          <span className="swatch" style={{ background: BRAND.fail }} />
          Failing floor
        </li>
      </ul>
      <Section title="Checklist">
        <Checklist
          key={`${design.id}:${design.floors.length}`}
          design={design}
          onFailing={onFailing}
        />
      </Section>
      <BonusPanel result={result} bonuses={bonuses} onBonus={onBonus} />
    </>
  );
}
