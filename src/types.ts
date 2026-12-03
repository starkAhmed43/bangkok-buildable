export type LngLat = [number, number];
export type XY = [number, number]; // local metres, x east, y north, origin = EngineResult.origin
export type BuildingType =
  | 'condo'
  | 'hotel'
  | 'office'
  | 'retail'
  | 'mixed'
  | 'detached'
  | 'townhouse'
  | 'shophouse';
export interface ZoneInfo {
  zone: string;
  far: number;
  osrPct: number;
  areaId: number | null;
  source: 'bma';
}
export type WidthSrc = 'osm' | 'lanes' | 'class' | 'gap' | 'user';
export interface RoadLine {
  id: string;
  name: string | null;
  widthM: number;
  widthSrc: WidthSrc;
  coords: LngLat[];
}
// edge i = segment from input plot vertex i to vertex i+1 (input order, before any orientation change)
export interface RoadFrontage {
  edge: number;
  widthM: number;
  widthSrc: WidthSrc;
  name: string | null;
  roadId: string | null;
}
/**
 * A plot edge that runs along public water (MR 55 ข้อ 42). A channel is a river, canal or ditch and
 * needs its width. A large water body is a marsh, lake or sea.
 */
export type WaterEdge = { edge: number } & (
  | { kind: 'channel'; widthM: number }
  | { kind: 'large' }
);
export interface EngineInput {
  requestId: number;
  plot: LngLat[];
  zone: ZoneInfo;
  buildingType: BuildingType;
  frontages: RoadFrontage[];
  /** A water edge replaces any road frontage on the same edge. Absent means none. */
  waterEdges?: WaterEdge[];
  railDistanceM: number | null;
  bonuses: { id: string; amount: number }[];
  designParams: Record<string, Record<string, number>>; // designId -> paramId -> value
}
export interface Check {
  id: string;
  label: string;
  value: number;
  limit: number;
  unit: string;
  pass: boolean;
  margin: number;
  clause: string;
  note?: string;
  /** Text for the value column, when "value / limit" would mislead. */
  shown?: string;
}
export interface FloorSlice {
  z0: number;
  z1: number;
  rings: XY[][];
}
export interface EngineResult {
  requestId: number;
  origin: LngLat;
  plotAreaM2: number;
  plotRai: { rai: number; ngan: number; wah: number };
  maxFloorAreaM2: number;
  /** Floor area the envelope holds, after the FAR and 10,000 m² limits. */
  envelopeUsableM2: number;
  minOpenSpaceM2: number;
  maxHeightM: number;
  maxFloors: number;
  envelope: FloorSlice[];
  checks: Check[];
  notes: string[];
  rules: RuleRow[];
  planes: RulePlane[];
  envelopeMode: 'high-rise' | 'low-rise' | 'none';
  designs: Design[];
  bonusOptions: BonusOption[];
  bonusFar: number;
  whatIfs: WhatIf[];
  binding: { ruleId: string; title: string; explanation: string } | null;
}
export type FloorUse = 'residential' | 'hotel' | 'office' | 'retail' | 'parking' | 'lobby';
export interface DesignFloor {
  z0: number;
  z1: number;
  rings: XY[][];
  use: FloorUse;
  areaM2: number;
  core: XY[] | null;
}
export interface DesignParam {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
}
export interface DesignCheck extends Check {
  failFloors: number[]; // indexes into Design.floors where it fails; [] if pass or not floor-specific
}
export interface Design {
  id: string;
  kind: string;
  name: string;
  summary: string;
  params: DesignParam[];
  floors: DesignFloor[];
  metrics: {
    gfaM2: number;
    far: number;
    heightM: number;
    floors: number;
    footprintM2: number;
    openSpaceM2: number;
    units: number | null;
    parkingRequired: number;
    parkingProvided: number;
  };
  checks: DesignCheck[];
  pass: boolean;
  bindingCheckId: string | null;
}
export interface BonusOption {
  id: string;
  title: string;
  titleTh: string;
  clause: string;
  inputLabel: string;
  unit: string;
  available: boolean;
  reason?: string;
  note?: string;
}
export interface WhatIf {
  id: string;
  label: string;
  gainM2: number;
  /** The best design fails now and passes with this change. */
  passes: boolean;
  apply: {
    frontages?: RoadFrontage[];
    bonuses?: { id: string; amount: number }[];
  };
}
export interface RuleRow {
  id: string;
  title: string;
  titleTh: string;
  value: string;
  clause: string;
  quoteTh: string;
  quoteEn: string;
  applies: boolean;
  binding: boolean;
}
export interface RulePlane {
  id: string;
  label: string;
  kind: 'setback' | 'height' | 'clearance';
  polygon: [number, number, number][]; // local metres, x east, y north, z up
  holes?: [number, number, number][][]; // rings cut out of the polygon
}
