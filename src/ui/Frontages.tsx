import { createContext, useContext, useEffect, useState } from 'react';
import { edgeHover } from '../map/highlight';
import { WIDTH_SOURCE } from '../rules/widthSource';
import { waterSetbackM } from '../rules/y10';
import type { RoadFrontage, WaterEdge } from '../types';
import { useHoverProps } from './hover';
import { parseWidth, widthProblem } from './width';

const LIMITS_M = [6, 10, 12, 16, 18, 20, 30];
const MANUAL_WIDTH_M = 8;
const DEFAULT_CANAL_M = 5;

/** The water edges and how to change them. App provides it, so the site tab needs no new props. */
export const WaterContext = createContext<{
  edges: WaterEdge[];
  /** A plot change removed a water edge and the user has not added one since. */
  lost: boolean;
  onChange: (next: WaterEdge[]) => void;
}>({ edges: [], lost: false, onChange: () => undefined });

/** The nearest limit within 1 m of the width, if any. */
const nearLimit = (w: number) => LIMITS_M.find((l) => Math.abs(w - l) <= 1);

/** A width box that keeps what the user types and says so when the text is not a usable width. */
function WidthInput({
  edge,
  widthM,
  onValid,
  what = 'Road',
}: {
  edge: number;
  what?: string;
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
          aria-label={`${what} width of edge ${edge + 1} in metres`}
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
  /** A frontage was removed. */
  onRemoved: () => void;
  /** No road data cell covers the plot. */
  noRoadData?: boolean;
}

export default function Frontages({
  edgeCount,
  frontages,
  onChange,
  onRemoved,
  noRoadData,
}: Props) {
  const water = useContext(WaterContext);
  const { set: setHover, props: hoverProps } = useHoverProps();
  const marked = new Set(frontages.map((f) => f.edge));
  const wet = new Set(water.edges.map((w) => w.edge));
  const dry = Array.from({ length: edgeCount }, (_, i) => i).filter((i) => !wet.has(i));
  const setWater = (edge: number, next: WaterEdge) =>
    water.onChange(water.edges.map((w) => (w.edge === edge ? next : w)));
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
              {...hoverProps(edgeHover(f.edge, wet.has(f.edge)))}
            >
              <span className="label">
                Edge {f.edge + 1}: {f.name ?? 'Unnamed road'}
              </span>
              <WidthInput edge={f.edge} widthM={f.widthM} onValid={(w) => edit(f.edge, w)} />
              <button
                type="button"
                aria-label={`Remove edge ${f.edge + 1}`}
                onClick={() => {
                  setHover(null);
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
      <h2 className="sub">Water edges</h2>
      <p className="empty-note">
        Is there a canal along the plot? Add it here. The tool cannot find canals by itself.
      </p>
      <div role="status">
        {water.lost && (
          <p className="warn">
            A water edge was removed because the plot changed. Add it again if the water is still
            there.
          </p>
        )}
      </div>
      <ul className="frontages">
        {water.edges.map((w) => (
          <li key={w.edge} className="frontage" {...hoverProps(edgeHover(w.edge, true))}>
            <span className="label">Edge {w.edge + 1}</span>
            <select
              aria-label={`Water type of edge ${w.edge + 1}`}
              value={w.kind}
              onChange={(e) =>
                setWater(
                  w.edge,
                  e.target.value === 'large'
                    ? { edge: w.edge, kind: 'large' }
                    : { edge: w.edge, kind: 'channel', widthM: DEFAULT_CANAL_M },
                )
              }
            >
              <option value="channel">Canal or river</option>
              <option value="large">Lake, marsh or sea</option>
            </select>
            <button
              type="button"
              aria-label={`Remove water edge ${w.edge + 1}`}
              onClick={() => {
                setHover(null);
                water.onChange(water.edges.filter((x) => x.edge !== w.edge));
                onRemoved();
              }}
            >
              Remove
            </button>
            {w.kind === 'channel' && (
              <WidthInput
                edge={w.edge}
                what="Water"
                widthM={w.widthM}
                onValid={(widthM) => setWater(w.edge, { ...w, widthM })}
              />
            )}
            <span className="note">
              {waterSetbackM(w)} m from the plot edge.
              {marked.has(w.edge) &&
                ' This edge is also a road frontage. The water setback replaces the road setback.'}
            </span>
          </li>
        ))}
      </ul>
      {dry.length > 0 && (
        <label className="field add-frontage">
          Add a water edge
          <select
            value=""
            onChange={(e) =>
              water.onChange(
                [
                  ...water.edges,
                  { edge: +e.target.value, kind: 'channel' as const, widthM: DEFAULT_CANAL_M },
                ].sort((a, b) => a.edge - b.edge),
              )
            }
          >
            <option value="">Pick an edge</option>
            {dry.map((i) => (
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
