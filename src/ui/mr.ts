/** "MR" spelled out. Each tab spells it out once, in its first clause that names it. */
export const spellMr = (text: string) => text.replace(/\bMR\b/, 'Ministerial Regulation (MR)');

/** Index of the first text that names an MR, or -1. */
export const firstMr = (texts: string[]) => texts.findIndex((t) => /\bMR\b/.test(t));
