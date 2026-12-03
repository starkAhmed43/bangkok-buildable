import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDown, Target } from 'lucide-react';
import { ruleHover } from '../map/highlight';
import type { EngineResult } from '../types';
import { meaningOf } from './glossary';
import { useHoverProps } from './hover';
import { firstMr, spellMr } from './mr';
import { Term } from './parts';

export default function RulesTab({ result }: { result: EngineResult }) {
  const mr = firstMr(result.rules.map((r) => r.clause));
  const { props: hoverProps } = useHoverProps();
  return (
    <ul className="rules">
      {result.rules.map((r, i) => (
        <li
          key={r.id}
          className="rule"
          data-applies={r.applies}
          {...hoverProps(ruleHover(r.id, result.planes))}
        >
          <Collapsible.Root>
            <div className="rule-head">
              <Collapsible.Trigger className="rule-trigger">
                <ChevronDown size={14} aria-hidden />
                <span className="rule-text">
                  <span className="title">
                    {r.applies ? r.title : `Does not apply: ${r.title}`}
                    {r.applies && r.binding && (
                      <span className="chip">
                        <Target size={11} aria-hidden /> Binding
                      </span>
                    )}
                  </span>
                  <span className="th" lang="th">
                    {r.titleTh}
                  </span>
                  <span className="value">{r.value}</span>
                  <span className="clause">{i === mr ? spellMr(r.clause) : r.clause}</span>
                </span>
              </Collapsible.Trigger>
              <Term th={r.titleTh} meaning={meaningOf(r.id)} label={r.title} />
            </div>
            <Collapsible.Content className="quote">
              <blockquote lang="th">{r.quoteTh}</blockquote>
              <p className="note">
                <b>Our translation:</b> {r.quoteEn}
              </p>
            </Collapsible.Content>
          </Collapsible.Root>
        </li>
      ))}
    </ul>
  );
}
