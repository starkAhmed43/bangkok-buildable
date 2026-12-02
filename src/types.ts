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
export type WidthSrc = 'osm' | 'lanes' | 'class' | 'user';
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
export interface EngineInput {
  requestId: number;
  plot: LngLat[];
  zone: ZoneInfo;
  buildingType: BuildingType;
  frontages: RoadFrontage[];
  railDistanceM: number | null;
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
  minOpenSpaceM2: number;
  maxHeightM: number;
  maxFloors: number;
  envelope: FloorSlice[];
  checks: Check[];
  notes: string[];
  rules: RuleRow[];
  planes: RulePlane[];
  envelopeMode: 'high-rise' | 'low-rise' | 'none';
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
}
