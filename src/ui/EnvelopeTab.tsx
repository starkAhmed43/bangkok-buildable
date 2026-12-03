import type { EngineResult, RulePlane, XY, ZoneInfo } from '../types';
import { useHoverProps } from './hover';
import { Qty, Section } from './parts';
import { ShadowControls, type ShadowProps } from './ShadowControls';
import { PLANE_KINDS, PLANE_STYLE } from './tokens';

type PlaneKind = RulePlane['kind'];

const MODE_TEXT = {
  'high-rise':
    'High-rise. The building is 23 m or taller, or 10,000 m² or larger. It keeps 6 m clear of the plot lines and public roads.',
  'low-rise':
    'Low-rise. The building is below 23 m. Side and rear setbacks follow Ministerial Regulation (MR) 55.',
  none: 'No building space. The rules leave no room for a building on this plot.',
};

const NO_RIGHTS_TEXT = 'This zone allows no private building under the plan.';

const ringArea = (ring: XY[]) =>
  ring.reduce((s, [x, y], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length];
    return s + (x * y2 - x2 * y) / 2;
  }, 0);

export interface EnvelopeProps {
  result: EngineResult;
  zone: ZoneInfo | null;
  kinds: ReadonlySet<PlaneKind>;
  onKinds: (next: ReadonlySet<PlaneKind>) => void;
  shadows: ShadowProps;
}

export default function EnvelopeTab({ result, zone, kinds, onKinds, shadows }: EnvelopeProps) {
  const { props: hoverProps } = useHoverProps();
  if (!result) return <p>Draw a plot to see the space the building may fill.</p>;
  const toggle = (k: PlaneKind) => {
    const next = new Set(kinds);
    if (!next.delete(k)) next.add(k);
    onKinds(next);
  };
  return (
    <>
      <p className="lead">
        {zone && zone.far <= 0 ? NO_RIGHTS_TEXT : MODE_TEXT[result.envelopeMode]}
      </p>
      <Section title="Rule surfaces">
        <ul className="legend">
          {PLANE_KINDS.map((k) => (
            <li key={k}>
              <label>
                <input type="checkbox" checked={kinds.has(k)} onChange={() => toggle(k)} />
                <span className="swatch" style={{ background: PLANE_STYLE[k].color }} />
                {PLANE_STYLE[k].label}
              </label>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Sun and shadows">
        <ShadowControls {...shadows} />
      </Section>
      {result.envelope.length > 0 && (
        <Section title="Floors">
          <p className="note">
            Space the rules allow on each floor. The building may use up to{' '}
            <Qty value={result.envelopeUsableM2} unit="m²" /> of it.
          </p>
          <table className="floors">
            <thead>
              <tr>
                <th scope="col">Floor</th>
                <th scope="col">Height</th>
                <th scope="col" className="r">
                  Area
                </th>
              </tr>
            </thead>
            <tbody>
              {result.envelope.map((s, i) => (
                <tr key={s.z0} {...hoverProps({ planes: [], slice: i })}>
                  <td>
                    <button
                      type="button"
                      className="floor-btn"
                      aria-label={`Show floor ${i + 1} on the map`}
                    >
                      {i + 1}
                    </button>
                  </td>
                  <td>
                    <Qty value={s.z0} digits={1} /> to <Qty value={s.z1} unit="m" digits={1} />
                  </td>
                  <td className="r">
                    <Qty value={Math.abs(s.rings.reduce((a, r) => a + ringArea(r), 0))} unit="m²" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
    </>
  );
}
