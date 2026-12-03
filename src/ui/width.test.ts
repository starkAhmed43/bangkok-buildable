import { describe, expect, it } from 'vitest';
import { parseWidth, widthProblem } from './width';

describe('road width text', () => {
  it('reads a dot or a comma as the decimal mark', () => {
    expect(parseWidth('6.5')).toBe(6.5);
    expect(parseWidth('6,5')).toBe(6.5);
    expect(parseWidth(' 12 ')).toBe(12);
  });
  it('rejects letters and exponents', () => {
    for (const t of ['abc', '1e9', '6m', '', '-3', '--']) expect(widthProblem(t)).toMatch(/number/);
  });
  it('limits the range to 1 to 200 m', () => {
    expect(widthProblem('0.5')).toMatch(/1 to 200 m/);
    expect(widthProblem('201')).toMatch(/1 to 200 m/);
    expect(widthProblem('1')).toBeNull();
    expect(widthProblem('200')).toBeNull();
  });
});
