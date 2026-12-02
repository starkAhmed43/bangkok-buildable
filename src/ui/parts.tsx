import * as Tooltip from '@radix-ui/react-tooltip';
import { CircleCheck, CircleX, Info, LoaderCircle, TriangleAlert } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { Check } from '../types';
import { num } from './format';

/** A number with its unit in a lighter tone. */
export function Qty({
  value,
  unit,
  digits = 0,
}: {
  value: number;
  unit?: string;
  digits?: number;
}) {
  return (
    <span className="qty">
      {num(value, digits)}
      {unit && <span className="unit"> {unit}</span>}
    </span>
  );
}

export function Badge({ pass }: { pass: boolean }) {
  const Icon = pass ? CircleCheck : CircleX;
  return (
    <span className="mark" data-pass={pass}>
      <Icon size={14} aria-hidden />
      {pass ? 'Pass' : 'Fail'}
    </span>
  );
}

/** Margin to the limit, in words: "1.2 m spare" or "0.8 m over". A very large margin reads "well within". */
export function Margin({ check }: { check: Check }) {
  if (!Number.isFinite(check.limit) || (check.limit === 0 && check.margin === 0)) return null;
  const unit = check.unit ? ` ${check.unit}` : '';
  const wide = check.limit > 0 && check.margin > 10 * check.limit;
  return (
    <span className="margin" data-pass={check.pass}>
      {wide
        ? 'Well within the limit'
        : check.margin >= 0
          ? `+${num(check.margin, 1)}${unit} spare`
          : `${num(-check.margin, 1)}${unit} over`}
    </span>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export function Facts({ rows }: { rows: [string, ReactNode, string?][] }) {
  return (
    <dl className="facts">
      {rows.map(([label, value, hint]) => (
        <div key={label} className="fact">
          <dt>
            {label}
            {hint && <Term meaning={hint} label={label} />}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The info icon next to a rule term. A tap or click opens the tip, so touch screens work. */
export function Term({ th, meaning, label }: { th?: string; meaning?: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip.Root open={open} onOpenChange={setOpen}>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          className="info"
          aria-label={`About ${label}`}
          onClick={() => setOpen(true)}
        >
          <Info size={14} aria-hidden />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tip" side="top" sideOffset={6} collisionPadding={8}>
          {th && (
            <span lang="th" className="tip-th">
              {th}
            </span>
          )}
          {meaning && <span>{meaning}</span>}
          <Tooltip.Arrow className="tip-arrow" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function Skeleton({ lines = 4, label }: { lines?: number; label: string }) {
  return (
    <div className="skeleton" role="status" aria-label={label}>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} style={{ width: `${95 - ((i * 17) % 40)}%` }} />
      ))}
      <span className="skeleton-text">{label}</span>
    </div>
  );
}

export function Spinner({ label, className }: { label: string; className?: string }) {
  return (
    <span className={`spinner-text ${className ?? ''}`} role="status">
      <LoaderCircle size={14} className="spin" aria-hidden />
      {label}
    </span>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="error-block" role="alert">
      <TriangleAlert size={18} aria-hidden />
      <div>
        <p>{message}</p>
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    </div>
  );
}

/** Shown in a tab that has no result yet. */
export function Placeholder({ waiting, text }: { waiting: boolean; text: string }) {
  return waiting ? <Skeleton label="Loading…" /> : <p className="empty-note">{text}</p>;
}
