export const num = (n: number, digits = 0) =>
  n.toLocaleString('en-US', { maximumFractionDigits: digits });

/** "1 floor", "2 floors". The plural is `one` plus "s" unless `many` is given. */
export const count = (n: number, one: string, many = `${one}s`) =>
  `${num(n)} ${n === 1 ? one : many}`;

const SINGULAR: Record<string, string> = { floors: 'floor', stalls: 'stall' };

/** A unit as it reads next to the number `n`: "1 floor", "2 floors". */
export const unitFor = (n: number, unit: string) => (n === 1 ? (SINGULAR[unit] ?? unit) : unit);

/** The unit with the space that sets it off from the number. A percent sign needs none. */
export const unitText = (n: number, unit: string) => {
  const u = unitFor(n, unit);
  return u === '%' ? u : ` ${u}`;
};
