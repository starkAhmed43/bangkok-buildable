import type { WidthSrc } from '../types';

/** How the panel says where a road width comes from. */
export const WIDTH_SOURCE: Record<WidthSrc, string> = {
  osm: 'from OSM width tag',
  lanes: 'estimated from lanes',
  class: 'class default',
  gap: 'capped by building gap',
  user: 'your value',
};
