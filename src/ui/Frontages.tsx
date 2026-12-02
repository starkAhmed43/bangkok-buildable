import { useEffect, useState } from 'react';
import type { RoadFrontage, WidthSrc } from '../types';

const LIMITS_M = [6, 10, 12, 16, 18, 20, 30];
const SOURCE_LABEL: Record<WidthSrc, string> = {
  osm: 'from OSM width',
  lanes: 'estimated from lanes',
  class: 'class default',
  user: 'your value',
};
const MANUAL_WIDTH_M = 8;

/** The nearest limit within 1 m of the width, if any. */
const nearLimit = (w: number) => LIMITS_M.find((l) => Math.abs(w - l) <= 1);

/** A width box that keeps what the user types and says so when the value is not above 0. */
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
  useEffect(() => setText((t) => (parseFloat(t) === widthM ? t : String(widthM))), [widthM]);
  return (
    <>
      <label className="width">
        <input
          type="number"
          min={1}
          step={0.5}
          value={text}
          aria-label={`Road width of edge ${edge + 1} in metres`}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.valueAsNumber > 0) onValid(e.target.valueAsNumber);
          }}
        />
        <span className="unit">m</span>
      </label>
      {!(parseFloat(text) > 0) && (
        <span className="warn">
          Enter a road width above 0 m. The last valid width stays in use.
        </span>
      )}
    </>
  );
}

interface Props {
  edgeCount: number;
  frontages: RoadFrontage[];
  onChange: (next: RoadFrontage[]) => void;
  onHover: (edge: number | null) => void;
  /** No road data cell covers the plot. */
  noRoadData?: boolean;
}

export default function Frontages({ edgeCount, frontages, onChange, onHover, noRoadData }: Props) {
  const marked = new Set(frontages.map((f) => f.edge));
  const free = Array.from({ length: edgeCount }, (_, i) => i).filter((i) => !marked.has(i));
  const edit = (edge: number, widthM: number) =>
    onChange(frontages.map((f) => (f.edge === edge ? { ...f, widthM, widthSrc: 'user' } : f)));
  return (
    <>
      <h3>Road frontages</h3>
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
                }}
              >
                Remove
              </button>
              <span className="note">Road width {SOURCE_LABEL[f.widthSrc]}</span>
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
