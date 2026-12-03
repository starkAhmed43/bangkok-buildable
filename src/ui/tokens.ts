import type { FloorUse, RulePlane } from '../types';

/** Colours shared by the 3D scene and the CSS. `applyTokens` copies them to CSS variables. */
export const BRAND = {
  accent: '#1558a8',
  pass: '#17692f',
  fail: '#b3261e',
  warn: '#8a5a00',
  envelope: '#5b9bd5',
  envelopeLine: '#2f6ea8',
  core: '#5b616a',
  pick: '#ffd54a',
  zone: '#b5651d',
};
/** Opacity of the zone fill on the map and in the map key. */
export const ZONE_FILL_OPACITY = 0.12;

export const USE_STYLE: Record<FloorUse, { label: string; color: string }> = {
  residential: { label: 'Residential', color: '#e8b86d' },
  hotel: { label: 'Hotel', color: '#c98fbf' },
  office: { label: 'Office', color: '#6fb0d8' },
  retail: { label: 'Retail', color: '#e38b72' },
  parking: { label: 'Parking', color: '#a9b2bc' },
  lobby: { label: 'Lobby', color: '#8fbf9f' },
};
export const USE_KINDS = Object.keys(USE_STYLE) as FloorUse[];

export const PLANE_STYLE: Record<RulePlane['kind'], { label: string; color: string }> = {
  setback: { label: 'Setback', color: '#e0a458' },
  height: { label: 'Height plane', color: '#9b7ec8' },
  clearance: { label: 'Clearance', color: '#5eb88a' },
};
export const PLANE_KINDS = Object.keys(PLANE_STYLE) as RulePlane['kind'][];

/** Panel width on desktop and the phone sheet heights, shared with the map camera. */
export const PANEL_W = 400;
/** Phone sheet heights as a share of the screen. */
export const SHEET = { peek: 0.4, middle: 0.6, full: 0.88 };
export const PHONE_MAX_W = 767;

export function applyTokens(root: HTMLElement = document.documentElement) {
  const set = (name: string, value: string) => root.style.setProperty(`--${name}`, value);
  for (const [k, v] of Object.entries(BRAND))
    set(
      k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`),
      v,
    );
  for (const [k, v] of Object.entries(USE_STYLE)) set(`use-${k}`, v.color);
  for (const [k, v] of Object.entries(PLANE_STYLE)) set(`plane-${k}`, v.color);
  set('zone-fill', `${ZONE_FILL_OPACITY * 100}%`);
  set('panel-w', `${PANEL_W}px`);
  // On a short screen the peek height has room for the Draw button and one sample.
  set('sheet-peek', `max(${SHEET.peek * 100}dvh, 18rem)`);
  set('sheet-middle', `${SHEET.middle * 100}dvh`);
  set('sheet-full', `${SHEET.full * 100}dvh`);
}
