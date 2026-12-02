import * as Collapsible from '@radix-ui/react-collapsible';
import * as Slider from '@radix-ui/react-slider';
import { ChevronDown, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { hex, USE_KINDS, USE_STYLE } from '../map/designMesh';
import type { Design, DesignParam, EngineResult, WhatIf } from '../types';
import BindingCard from './BindingCard';
import BonusPanel from './BonusPanel';
import { num } from './format';
import { useDebounced } from './useDebounced';

const DEBOUNCE_MS = 150;

export interface DesignsProps {
  result: EngineResult | null;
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
      <span id={`slider-${p.id}`}>{p.label}</span>
      <output>
        {num(value, 2)} {p.unit}
      </output>
      <Slider.Root
        className="slider"
        aria-labelledby={`slider-${p.id}`}
        min={p.min}
        max={p.max}
        step={p.step}
        value={[value]}
        onValueChange={([v]) => setValue(v)}
      >
        <Slider.Track className="slider-track">
          <Slider.Range className="slider-range" />
        </Slider.Track>
        <Slider.Thumb className="slider-thumb" />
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
  const f = picked === null ? null : design.floors[picked];
  return (
    <Collapsible.Root className="floor-list">
      <Collapsible.Trigger className="floor-trigger">
        <ChevronDown size={14} aria-hidden /> Floors ({design.floors.length})
      </Collapsible.Trigger>
      <Collapsible.Content>
        <ul onMouseLeave={() => onPick(null)}>
          {design.floors.map((fl, i) => (
            <li key={i} data-picked={picked === i} onMouseEnter={() => onPick(i)}>
              <span className="swatch" style={{ background: hex(USE_STYLE[fl.use].color) }} />
              <span>Floor {floorName(design, i)}</span>
              <span>{USE_STYLE[fl.use].label}</span>
              <span>{num(fl.areaM2)} m²</span>
            </li>
          ))}
        </ul>
      </Collapsible.Content>
      {f && picked !== null && (
        <p className="note">
          Floor {floorName(design, picked)}: {USE_STYLE[f.use].label.toLowerCase()}, {num(f.areaM2)}{' '}
          m²
        </p>
      )}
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
      <span className="design-mark" data-pass={d.pass}>
        {d.pass ? 'Pass' : 'Fail'}
      </span>
      <span className="design-summary">{d.summary}</span>
      <span className="design-stats">
        GFA {num(m.gfaM2)} m², {m.floors} floors, {num(m.heightM, 1)} m
        {m.units !== null && `, ${m.units} units`}
        <br />
        FAR {num(m.far, 2)} of {num(farLimit, 2)}, parking {m.parkingProvided} of{' '}
        {m.parkingRequired}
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
  const floors = design.checks.find((c) => c.id === id)?.failFloors ?? [];
  const key = floors.join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: key stands for floors
  useEffect(() => onFailing(floors), [key, onFailing]);
  useEffect(() => () => onFailing([]), [onFailing]);
  return (
    <ul className="checks design-checks">
      {design.checks.map((c) => {
        const failing = !c.pass && c.failFloors.length > 0;
        return (
          // biome-ignore lint/a11y/useKeyWithClickEvents: hover and click only add a 3D highlight
          <li
            key={c.id}
            className="check"
            data-pass={c.pass}
            data-binding={c.id === design.bindingCheckId}
            data-active={c.id === id}
            onMouseEnter={() => failing && setHover(c.id)}
            onMouseLeave={() => setHover(null)}
            onClick={() => failing && setPin((p) => (p === c.id ? null : c.id))}
          >
            <span className="mark">{c.pass ? 'Pass' : 'Fail'}</span>
            <span className="label">
              {c.label}
              {c.id === design.bindingCheckId && (
                <span className="badge">
                  <Target size={11} aria-hidden /> Binding
                </span>
              )}
            </span>
            <span className="value">
              {num(c.value, 2)} / {num(c.limit, 2)} {c.unit}
            </span>
            <span className="clause">
              {c.clause}. Margin {c.margin >= 0 ? '+' : ''}
              {num(c.margin, 2)} {c.unit}
            </span>
            {c.note && <span className="note">{c.note}</span>}
          </li>
        );
      })}
    </ul>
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
  if (!result) return <p>Draw a plot to see concept designs and their checks.</p>;
  if (result.designs.length === 0) return <p>No concept design fits this plot.</p>;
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
      <ul className="legend use-legend">
        {USE_KINDS.map((k) => (
          <li key={k}>
            <span className="swatch" style={{ background: hex(USE_STYLE[k].color) }} />
            {USE_STYLE[k].label}
          </li>
        ))}
        <li>
          <span className="swatch" style={{ background: '#555a60' }} />
          Core
        </li>
      </ul>
      <h3>Checklist</h3>
      <Checklist
        key={`${design.id}:${design.floors.length}`}
        design={design}
        onFailing={onFailing}
      />
      <BonusPanel result={result} bonuses={bonuses} onBonus={onBonus} />
    </>
  );
}
