# src/styles/fonts.css
Loads the Noto Sans Thai font for Thai text only.

## Inputs and outputs
- Two `@font-face` rules for weights 400 and 600. The files are `public/fonts/noto-sans-thai-thai-400-normal.woff2` and `...-600-normal.woff2`. The licence is `public/fonts/OFL.txt`.

## How it works
1. `unicode-range` limits the font to Thai characters (U+0E01-0E5B) and a few joiners. The browser fetches a file only when the page shows such a character.
2. Latin text uses the system font stack from `--font` in `tokens.css`.
3. `font-display: swap` shows text at once with a fallback font.

## Rules and decisions
- Decision 44: Latin text uses a sans-serif font. Thai text uses a subset of Noto Sans Thai.
- Decision 42: a small first load.

## Used by and uses
- Used by: `src/main.tsx`
- Uses: `public/fonts/*.woff2`

## Limits and known issues
- The URLs start with `/fonts/`. Vite adds the base path (`/bangkok-buildable/`) at build time.
- No test.
