import { useEffect, useState } from 'react';
import { WIDTH_SOURCE } from '../rules/widthSource';
import type { RoadFrontage } from '../types';
import { parseWidth, widthProblem } from './width';

const LIMITS_M = [6, 10, 12, 16, 18, 20, 30];
const MANUAL_WIDTH_M = 8;

/** The nearest limit within 1 m of the width, if any. */
const nearLimit = (w: number) => LIMITS_M.find((l) => Math.abs(w - l) <= 1);

/** A width box that keeps what the user types and says so when the text is not a usable width. */
function WidthInput({
  edge,
  widthM,
  onValid,
}: {
  edge: number;
  widthM: number;
  onValid: (widthM: number) => void;
}) {
  const [text, setText] = useState(String(widthM));
  useEffect(() => setText((t) => (parseWidth(t) === widthM ? t : String(widthM))), [widthM]);
  const problem = widthProblem(text);
  return (
    <>
      <label className="width">
        <input
          type="text"
          inputMode="decimal"
          value={text}
          aria-label={`Road width of edge ${edge + 1} in metres`}
          aria-invalid={problem !== null}
          onChange={(e) => {
            setText(e.target.value);
            if (widthProblem(e.target.value) === null) onValid(parseWidth(e.target.value)!);
          }}
        />
        <span className="unit">m</span>
      </label>
      {problem && <span className="warn">{problem}</span>}
    </>
  );
}

interface Props {
  edgeCount: number;
  frontages: RoadFrontage[];
  onChange: (next: RoadFrontage[]) => void;
  onHover: (edge: number | null) => void;
  /** A frontage was removed. */
  onRemoved: () => void;
  /** No road data cell covers the plot. */
  noRoadData?: boolean;
}

export default function Frontages({
  edgeCount,
  frontages,
  onChange,
  onHover,
  onRemoved,
  noRoadData,
}: Props) {
  const marked = new Set(frontages.map((f) => f.edge));
  const free = Array.from({ length: edgeCount }, (_, i) => i).filter((i) => !marked.has(i));
  const edit = (edge: number, widthM: number) =>
    onChange(frontages.map((f) => (f.edge === edge ? { ...f, widthM, widthSrc: 'user' } : f)));
  return (
    <>
      <h2 className="sub">Road frontages</h2>
      {frontages.length === 0 && (
        <p className="empty-note">
          {noRoadData
            ? 'No road data here. Add frontages by hand.'
            : 'No road found along the plot edges.'}
        </p>
      )}
      <ul className="frontages">
        {frontages.map((f) => {
          const limit = nearLimit(f.widthM);
          return (
            <li
              key={f.edge}
              className="frontage"
              onMouseEnter={() => onHover(f.edge)}
              onMouseLeave={() => onHover(null)}
            >
              <span className="label">
                Edge {f.edge + 1}: {f.name ?? 'Unnamed road'}
              </span>
              <WidthInput edge={f.edge} widthM={f.widthM} onValid={(w) => edit(f.edge, w)} />
              <button
                type="button"
                aria-label={`Remove edge ${f.edge + 1}`}
                onClick={() => {
                  onHover(null);
                  onChange(frontages.filter((x) => x.edge !== f.edge));
                  onRemoved();
                }}
              >
                Remove
              </button>
              <span className="note">Road width {WIDTH_SOURCE[f.widthSrc]}</span>
              {limit && (
                <span className="warn">Close to the {limit} m limit. Check the width on site.</span>
              )}
            </li>
          );
        })}
      </ul>
      {free.length > 0 && (
        <label className="field add-frontage">
          Add a frontage
          <select
            value=""
            onChange={(e) =>
              onChange(
                [
                  ...frontages,
                  {
                    edge: +e.target.value,
                    widthM: MANUAL_WIDTH_M,
                    widthSrc: 'user' as const,
                    name: null,
                    roadId: null,
                  },
                ].sort((a, b) => a.edge - b.edge),
              )
            }
          >
            <option value="">Pick an edge</option>
            {free.map((i) => (
              <option key={i} value={i}>
                Edge {i + 1}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
