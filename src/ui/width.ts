export const MIN_WIDTH_M = 1;
export const MAX_WIDTH_M = 200;

/** A road width from text. "6.5" and "6,5" both give 6.5. Null if the text is not a plain number. */
export function parseWidth(text: string): number | null {
  const t = text.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

/** Why a text is not a usable road width, or null if it is one. */
export function widthProblem(text: string): string | null {
  const w = parseWidth(text);
  if (w === null) return 'Enter the width as a number, for example 6.5.';
  if (w < MIN_WIDTH_M || w > MAX_WIDTH_M)
    return `Enter a width from ${MIN_WIDTH_M} to ${MAX_WIDTH_M} m. The last valid width stays in use.`;
  return null;
}
