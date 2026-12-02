import { Target } from 'lucide-react';
import type { EngineResult, WhatIf } from '../types';
import { num } from './format';

interface Props {
  result: EngineResult;
  onApply: (w: WhatIf) => void;
}

export default function BindingCard({ result, onApply }: Props) {
  const { binding, whatIfs } = result;
  if (!binding) return null;
  return (
    <section className="binding-card">
      <h3>
        <Target size={16} aria-hidden /> Limiting rule: {binding.title}
      </h3>
      <p>{binding.explanation}</p>
      {whatIfs.length > 0 && (
        <ul className="whatifs">
          {whatIfs.map((w) => (
            <li key={w.id}>
              <span>
                {w.label}: {w.passes && '+ passes'}
                {w.passes && w.gainM2 > 0 && ', '}
                {(!w.passes || w.gainM2 > 0) && `+${num(w.gainM2)} m²`}
              </span>
              <button type="button" onClick={() => onApply(w)}>
                Apply
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
