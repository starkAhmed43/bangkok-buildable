import { describe, expect, it } from 'vitest';
import { simplifyPlot } from './plot';
import { rectXY, toLL } from './test-utils';

describe('simplifyPlot', () => {
  it('drops corners within 0.3 m of the outline and keeps the rest', () => {
    const [a, b, c, d] = rectXY(40, 50);
    const ring = toLL([a, [0, a[1] + 0.1], b, c, [0, c[1] - 0.2], d]);
    expect(simplifyPlot(ring)).toEqual(toLL([a, b, c, d]));
  });

  it('keeps a corner that is more than 0.3 m out', () => {
    const [a, b, c, d] = rectXY(40, 50);
    const ring = toLL([a, [0, a[1] + 1], b, c, d]);
    expect(simplifyPlot(ring)).toHaveLength(5);
  });

  it('thins a 200-corner circle to under 60 corners', () => {
    const ring = toLL(
      Array.from({ length: 200 }, (_, k): [number, number] => [
        30 * Math.cos((2 * Math.PI * k) / 200),
        30 * Math.sin((2 * Math.PI * k) / 200),
      ]),
    );
    expect(simplifyPlot(ring).length).toBeLessThan(60);
  });
});
