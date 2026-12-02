import { describe, expect, it } from 'vitest';
import { hotelStalls, type ParkingUse, requiredStalls, rowUnitStalls } from './parking';

const none: ParkingUse = {
  units: 0,
  rowStalls: 0,
  unitNetM2: 0,
  hotelRooms: 0,
  officeM2: 0,
  retailM2: 0,
  buildingM2: 0,
  heightM: 0,
};

describe('parking, bylaw 2544 ข้อ 84', () => {
  it('hotel: 10 stalls for the first 30 rooms, then 1 per 5 rooms up to 100', () => {
    expect(hotelStalls(20)).toBe(10);
    expect(hotelStalls(80)).toBe(20); // 10 + (80 - 30) / 5
    expect(hotelStalls(100)).toBe(24); // 10 + 70 / 5
  });
  it('hotel above 100 rooms: 24 for the first 100, then 1 per 10 rooms', () => {
    expect(hotelStalls(150)).toBe(29); // 24 + 50 / 10
    expect(hotelStalls(151)).toBe(30); // a fraction counts as 1 stall
  });
  it('condominium: 1 stall per unit of 60 m² or more, none below', () => {
    expect(requiredStalls('condo', { ...none, units: 100, unitNetM2: 59.9 })).toBe(0);
    expect(requiredStalls('condo', { ...none, units: 100, unitNetM2: 60 })).toBe(100);
  });
  it('office and commerce: 1 per 60 m² from 300 m²', () => {
    expect(requiredStalls('office', { ...none, officeM2: 3000, buildingM2: 3000 })).toBe(50);
    expect(requiredStalls('retail', { ...none, retailM2: 299, buildingM2: 299 })).toBe(0);
    expect(requiredStalls('retail', { ...none, retailM2: 5000, buildingM2: 5000 })).toBe(84); // 83.3 rounds up
  });
  it('mixed use adds the uses, each rounded up (ข้อ 85)', () => {
    // 40 units of 60 m² net = 40, shops 1,000 m² / 60 = 17
    expect(
      requiredStalls('mixed', {
        ...none,
        units: 40,
        unitNetM2: 60,
        retailM2: 1000,
        buildingM2: 5000,
      }),
    ).toBe(57);
  });
  it('a large building takes the larger of the sum and 1 per 120 m²', () => {
    // Office 12,000 m²: 200 by use, 100 by area, so 200
    expect(requiredStalls('office', { ...none, officeM2: 12000, buildingM2: 12000 })).toBe(200);
    // 60 units of 60 m² in 12,000 m²: 60 by use, 100 by area, so 100
    expect(requiredStalls('condo', { ...none, units: 60, unitNetM2: 60, buildingM2: 12000 })).toBe(
      100,
    );
  });
  it('a building is large above 2,000 m², or from 15 m high above 1,000 m² (bylaw ข้อ 5(101))', () => {
    const condo = { ...none, units: 20, unitNetM2: 30 };
    // 20 small units need no stall by unit. 1 per 120 m² applies only to a large building.
    expect(requiredStalls('condo', { ...condo, buildingM2: 2000 })).toBe(0);
    expect(requiredStalls('condo', { ...condo, buildingM2: 2001 })).toBe(17);
    expect(requiredStalls('condo', { ...condo, buildingM2: 1500, heightM: 14.9 })).toBe(0);
    expect(requiredStalls('condo', { ...condo, buildingM2: 1500, heightM: 15 })).toBe(13);
    expect(requiredStalls('condo', { ...condo, buildingM2: 1000, heightM: 30 })).toBe(0);
  });
  it('a unit of 240 m² or less needs 1 stall, a larger one 1 per 120 m² (ข้อ 84(11))', () => {
    expect(rowUnitStalls(100)).toBe(1);
    expect(rowUnitStalls(240)).toBe(1);
    expect(rowUnitStalls(241)).toBe(3); // 2.01 rounds up
    expect(rowUnitStalls(300)).toBe(3);
    expect(rowUnitStalls(384)).toBe(4); // 6 m x 16 m x 4 floors
  });
  it('shophouse and townhouse take the row stalls, detached house none', () => {
    expect(requiredStalls('shophouse', { ...none, rowStalls: 9 })).toBe(9);
    expect(requiredStalls('townhouse', { ...none, rowStalls: 8 })).toBe(8);
    expect(requiredStalls('detached', { ...none, units: 1, rowStalls: 1 })).toBe(0);
  });
});
