export interface Rai {
  rai: number;
  ngan: number;
  wah: number;
}

/** 1 rai = 400 square wah = 1600 m². 1 ngan = 100 square wah. 1 square wah = 4 m². */
export function toRai(m2: number): Rai {
  const tenths = Math.round((m2 / 4) * 10); // square wah in tenths, so rounding carries correctly
  const rai = Math.floor(tenths / 4000);
  const ngan = Math.floor((tenths - rai * 4000) / 1000);
  return { rai, ngan, wah: (tenths - rai * 4000 - ngan * 1000) / 10 };
}
