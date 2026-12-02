// Everything that needs turf lives here, so App loads it with a dynamic import after a plot exists.
import { hasRoadData, loadRoads } from '../data/cells';
import { nearestPlatform, type Platform } from '../data/rail';
import { lookupZone } from '../data/zones';
import { applyEdits, deriveEdits, type Edits } from '../engine/edits';
import { detectFrontages } from '../engine/frontage';
import type { LngLat, RoadFrontage, ZoneInfo } from '../types';

const RAIL_FAILED = 'The rail data did not load, so the rail distance is unknown.';

export interface SiteData {
  zone: ZoneInfo | null;
  warning?: string;
  detected: RoadFrontage[];
  frontages: RoadFrontage[];
  platform: Platform | null;
  railNote?: string;
  noRoadData: boolean;
  edits: Edits;
}

/** Look up zone, roads and rail for a plot. Earlier edits to the road frontages carry over. */
export async function loadSite(plot: LngLat[], previous: Edits | null): Promise<SiteData> {
  const [found, roads, covered, rail] = await Promise.all([
    lookupZone(plot),
    loadRoads(plot),
    hasRoadData(plot),
    nearestPlatform(plot).then(
      (platform) => ({ platform, railNote: undefined }),
      () => ({ platform: null, railNote: RAIL_FAILED }),
    ),
  ]);
  const detected = detectFrontages(plot, roads);
  const frontages = previous ? applyEdits(previous, detected, plot) : detected;
  return {
    zone: found.zone,
    warning: found.warning,
    detected,
    frontages,
    noRoadData: !covered,
    edits: deriveEdits(plot, detected, frontages),
    ...rail,
  };
}
