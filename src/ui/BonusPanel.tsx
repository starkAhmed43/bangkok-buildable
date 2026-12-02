import type { EngineResult } from '../types';
import { num } from './format';
import { useDebounced } from './useDebounced';

const DEBOUNCE_MS = 300;

function AmountInput({
  value,
  disabled,
  onChange,
}: {
  value: number | undefined;
  disabled: boolean;
  onChange: (amount: number) => void;
}) {
  const [text, setText] = useDebounced(value === undefined ? '' : String(value), DEBOUNCE_MS, (t) =>
    onChange(Math.max(0, Number(t))),
  );
  return (
    <input
      type="number"
      min={0}
      disabled={disabled}
      value={text}
      onChange={(e) => setText(e.target.value)}
    />
  );
}

interface Props {
  result: EngineResult;
  bonuses: Record<string, number>;
  onBonus: (id: string, amount: number) => void;
}

export default function BonusPanel({ result, bonuses, onBonus }: Props) {
  if (result.bonusOptions.length === 0) return null;
  return (
    <section className="bonus-panel">
      <h3>FAR bonus</h3>
      <ul className="bonus-list">
        {result.bonusOptions.map((o) => (
          <li key={o.id} data-available={o.available}>
            {/* biome-ignore lint/a11y/noLabelWithoutControl: the input is inside AmountInput */}
            <label>
              <span className="title">{o.title}</span>
              <span className="th">{o.titleTh}</span>
              <span className="clause">{o.clause}</span>
              <span className="amount">
                {o.inputLabel}
                <AmountInput
                  value={bonuses[o.id]}
                  disabled={!o.available}
                  onChange={(amount) => onBonus(o.id, amount)}
                />
                {o.unit}
              </span>
            </label>
            {!o.available && o.reason && <span className="note">{o.reason}</span>}
            {o.note && <span className="note">{o.note}</span>}
          </li>
        ))}
      </ul>
      <p className="bonus-total">Bonus FAR +{num(result.bonusFar, 2)} (cap 20% of base)</p>
    </section>
  );
}
