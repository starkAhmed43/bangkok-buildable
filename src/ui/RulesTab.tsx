import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDown, Target } from 'lucide-react';
import type { EngineResult } from '../types';
import { meaningOf } from './glossary';
import { Term } from './parts';

export default function RulesTab({ result }: { result: EngineResult }) {
  return (
    <ul className="rules">
      {result.rules.map((r) => (
        <li key={r.id} className="rule" data-applies={r.applies}>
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
                  <span className="clause">{r.clause}</span>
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
