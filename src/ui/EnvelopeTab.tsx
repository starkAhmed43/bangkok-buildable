import { PLANE_KINDS, PLANE_STYLE, type PlaneKind } from '../map/envelopeMesh';
import type { EngineResult, XY, ZoneInfo } from '../types';
import { num } from './format';
import { ShadowControls, type ShadowProps } from './ShadowControls';

const MODE_TEXT = {
  'high-rise':
    'High-rise. The building is 23 m or taller, or 10,000 m² or larger. It keeps 6 m clear of the plot lines and public roads.',
  'low-rise': 'Low-rise. The building is below 23 m. Side and rear setbacks follow MR 55.',
  none: 'No building space. The rules leave no room for a building on this plot.',
};

const NO_RIGHTS_TEXT = 'This zone allows no private building under the plan.';

const ringArea = (ring: XY[]) =>
  ring.reduce((s, [x, y], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length];
    return s + (x * y2 - x2 * y) / 2;
  }, 0);

interface Props {
  result: EngineResult | null;
  zone: ZoneInfo | null;
  kinds: ReadonlySet<PlaneKind>;
  onKinds: (next: ReadonlySet<PlaneKind>) => void;
  shadows: ShadowProps;
}

export default function EnvelopeTab({ result, zone, kinds, onKinds, shadows }: Props) {
  if (!result) return <p>Draw a plot to see the space the building may fill.</p>;
  const toggle = (k: PlaneKind) => {
    const next = new Set(kinds);
    if (!next.delete(k)) next.add(k);
    onKinds(next);
  };
  return (
    <>
      <p>{zone && zone.far <= 0 ? NO_RIGHTS_TEXT : MODE_TEXT[result.envelopeMode]}</p>
      <h3>Rule surfaces</h3>
      <ul className="legend">
        {PLANE_KINDS.map((k) => (
          <li key={k}>
            <label>
              <input type="checkbox" checked={kinds.has(k)} onChange={() => toggle(k)} />
              <span
                className="swatch"
                style={{ background: `#${PLANE_STYLE[k].color.toString(16).padStart(6, '0')}` }}
              />
              {PLANE_STYLE[k].label}
            </label>
          </li>
        ))}
      </ul>
      <h3>Sun and shadows</h3>
      <ShadowControls {...shadows} />
      {result.envelope.length > 0 && (
        <>
          <h3>Floors</h3>
          <table className="floors">
            <thead>
              <tr>
                <th>Floor</th>
                <th>Height</th>
                <th>Area</th>
              </tr>
            </thead>
            <tbody>
              {result.envelope.map((s, i) => (
                <tr key={s.z0}>
                  <td>{i + 1}</td>
                  <td>
                    {num(s.z0, 1)} to {num(s.z1, 1)} m
                  </td>
                  <td>{num(Math.abs(s.rings.reduce((a, r) => a + ringArea(r), 0)))} m²</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
