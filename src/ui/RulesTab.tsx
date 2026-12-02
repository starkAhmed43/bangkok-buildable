import type { EngineResult } from '../types';

export default function RulesTab({ result }: { result: EngineResult | null }) {
  if (!result) return <p>Draw a plot to see the rules that apply to it.</p>;
  return (
    <ul className="rules">
      {result.rules.map((r) => (
        <li key={r.id} className="rule" data-applies={r.applies}>
          <details>
            <summary>
              <span className="title">
                {r.applies ? r.title : `Does not apply: ${r.title}`}
                {r.applies && r.binding && <span className="badge">Binding</span>}
              </span>
              <span className="th">{r.titleTh}</span>
              <span className="value">{r.value}</span>
              <span className="clause">{r.clause}</span>
            </summary>
            <blockquote lang="th">{r.quoteTh}</blockquote>
            <p className="note">
              <b>Our translation:</b> {r.quoteEn}
            </p>
          </details>
        </li>
      ))}
    </ul>
  );
}
