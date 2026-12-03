import { Target } from 'lucide-react';
import { ruleHover } from '../map/highlight';
import type { EngineResult, WhatIf } from '../types';
import { num } from './format';
import { useHoverProps } from './hover';

interface Props {
  result: EngineResult;
  onApply: (w: WhatIf) => void;
}

export default function BindingCard({ result, onApply }: Props) {
  const { binding, whatIfs } = result;
  const { props: hoverProps } = useHoverProps();
  if (!binding) return null;
  return (
    <section
      className="binding-card"
      aria-labelledby="binding-title"
      {...hoverProps(ruleHover(binding.ruleId, result.planes))}
    >
      <p className="eyebrow">
        <Target size={14} aria-hidden /> Limiting rule
      </p>
      <h2 id="binding-title">{binding.title}</h2>
      <p>{binding.explanation}</p>
      {whatIfs.length > 0 && (
        <>
          <p className="eyebrow">What if</p>
          <ul className="whatifs">
            {whatIfs.map((w) => (
              <li key={w.id}>
                <span>
                  {w.label}
                  <span className="unit">
                    {': '}
                    {w.passes && 'passes'}
                    {w.passes && w.gainM2 > 0 && ', '}
                    {(!w.passes || w.gainM2 > 0) && `+${num(w.gainM2)} m²`}
                  </span>
                </span>
                <button type="button" aria-label={`Apply: ${w.label}`} onClick={() => onApply(w)}>
                  Apply
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
