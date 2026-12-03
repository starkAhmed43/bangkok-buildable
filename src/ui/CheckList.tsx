import { Target } from 'lucide-react';
import type { Check, DesignCheck } from '../types';
import { num, unitText } from './format';
import { firstMr, spellMr } from './mr';
import { Badge, Margin } from './parts';

interface Props {
  checks: (Check | DesignCheck)[];
  bindingId?: string | null;
  activeId?: string | null;
  /** Failing rows with floors become buttons that report hover, focus and click. */
  onHover?: (id: string | null) => void;
  onToggle?: (id: string) => void;
}

const failFloors = (c: Check | DesignCheck) => ('failFloors' in c ? c.failFloors : []);

function valueText(c: Check | DesignCheck) {
  if (c.shown) return c.shown;
  if (!Number.isFinite(c.limit)) return 'No limit applies';
  const unit = c.unit && (
    <span className="unit">{unitText(c.limit > 0 ? c.limit : c.value, c.unit)}</span>
  );
  // A limit of 0 counts the rows that break the rule, so the count alone is clear.
  if (c.limit === 0)
    return (
      <>
        {num(c.value, 2)}
        {unit}
      </>
    );
  return (
    <>
      {num(c.value, 2)} / {num(c.limit, 2)}
      {unit}
    </>
  );
}

export default function CheckList({ checks, bindingId, activeId, onHover, onToggle }: Props) {
  const mr = firstMr(checks.map((c) => c.clause));
  return (
    <ul className="checks">
      {checks.map((c, i) => {
        const link = !c.pass && failFloors(c).length > 0;
        const body = (
          <>
            <Badge pass={c.pass} />
            <span className="label">
              {c.label}
              {c.id === bindingId && (
                <span className="chip">
                  <Target size={11} aria-hidden /> Binding
                </span>
              )}
            </span>
            <span className="value">{valueText(c)}</span>
            <Margin check={c} />
            <span className="clause">{i === mr ? spellMr(c.clause) : c.clause}</span>
            {link && <span className="hint">Select to show the floors in 3D</span>}
            {c.note && <span className="note">{c.note}</span>}
          </>
        );
        return (
          <li
            key={c.id}
            className="check"
            data-pass={c.pass}
            data-binding={c.id === bindingId}
            data-active={c.id === activeId}
          >
            {link ? (
              <button
                type="button"
                className="check-body"
                aria-pressed={c.id === activeId}
                onMouseEnter={() => onHover?.(c.id)}
                onMouseLeave={() => onHover?.(null)}
                onFocus={() => onHover?.(c.id)}
                onBlur={() => onHover?.(null)}
                onClick={() => onToggle?.(c.id)}
              >
                {body}
              </button>
            ) : (
              <div className="check-body">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
