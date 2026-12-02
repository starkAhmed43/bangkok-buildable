const RAD = Math.PI / 180;
const BANGKOK_MS = 7 * 3600000;

/** The instant at `hour` o'clock Bangkok time on the Bangkok calendar day of `now`. */
export function bangkokAt(now: Date, hour: number): Date {
  const w = new Date(now.getTime() + BANGKOK_MS);
  return new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate(), hour) - BANGKOK_MS);
}

/** Solar position (NOAA low-precision formulas). Azimuth runs clockwise from north. */
export function sunPosition(
  date: Date,
  lat: number,
  lng: number,
): { azimuthRad: number; altitudeRad: number } {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const t = (jd - 2451545) / 36525;
  const l0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
  const m = (357.52911 + t * (35999.05029 - t * 0.0001537)) * RAD;
  const c =
    Math.sin(m) * (1.914602 - t * (0.004817 + t * 0.000014)) +
    Math.sin(2 * m) * (0.019993 - t * 0.000101) +
    Math.sin(3 * m) * 0.000289;
  const omega = (125.04 - 1934.136 * t) * RAD;
  const lambda = (l0 + c - 0.00569 - 0.00478 * Math.sin(omega)) * RAD;
  const eps =
    (23 +
      (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 +
      0.00256 * Math.cos(omega)) *
    RAD;
  const decl = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const y = Math.tan(eps / 2) ** 2;
  const l0r = l0 * RAD;
  const eqTime =
    (4 *
      (y * Math.sin(2 * l0r) -
        2 * 0.016708634 * Math.sin(m) +
        4 * 0.016708634 * y * Math.sin(m) * Math.cos(2 * l0r) -
        0.5 * y * y * Math.sin(4 * l0r) -
        1.25 * 0.016708634 ** 2 * Math.sin(2 * m))) /
    RAD;
  const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  const trueSolarMin = (((utcMin + eqTime + 4 * lng) % 1440) + 1440) % 1440;
  const ha = (trueSolarMin / 4 - 180) * RAD;
  const phi = lat * RAD;
  const sinAlt = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(ha);
  const altitudeRad = Math.asin(sinAlt);
  // Azimuth from north, clockwise, from the east and north components of the sun direction.
  const east = -Math.cos(decl) * Math.sin(ha);
  const north = Math.sin(decl) * Math.cos(phi) - Math.cos(decl) * Math.cos(ha) * Math.sin(phi);
  return { azimuthRad: (Math.atan2(east, north) + 2 * Math.PI) % (2 * Math.PI), altitudeRad };
}
