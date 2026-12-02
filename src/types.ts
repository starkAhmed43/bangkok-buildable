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
export interface EngineInput {
  requestId: number;
  plot: LngLat[];
  zone: ZoneInfo;
  buildingType: BuildingType;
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
}
