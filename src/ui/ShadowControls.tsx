import { useEffect, useRef, useState } from 'react';
import { sunPosition } from '../map/sun';

const BKK = { lat: 13.75, lng: 100.5 };
const TZ_MS = 7 * 3600000;
const DAY_MS = 10000;
const START_MIN = 6 * 60;
const END_MIN = 18 * 60;
const PRESET_DAYS: [string, number, number][] = [
  ['21 Mar', 3, 21],
  ['21 Jun', 6, 21],
  ['21 Dec', 12, 21],
];
const PRESET_HOURS = [9, 12, 15];

/** A Date holds the instant. These helpers read and write its Bangkok wall-clock parts. */
const wall = (d: Date) => new Date(d.getTime() + TZ_MS);
const minutesOf = (d: Date) => wall(d).getUTCHours() * 60 + wall(d).getUTCMinutes();
const dateText = (d: Date) => wall(d).toISOString().slice(0, 10);
const fromParts = (y: number, mo: number, day: number, min: number) =>
  new Date(Date.UTC(y, mo - 1, day, 0, min) - TZ_MS);
const clock = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export interface ShadowProps {
  on: boolean;
  onChange(on: boolean): void;
  date: Date;
  onDate(d: Date): void;
  /** Sun position point, the plot centre. */
  lat?: number;
  lng?: number;
  /** The shadow buildings failed. The panel says so. */
  error?: string;
}

export function ShadowControls({
  on,
  onChange,
  date,
  onDate,
  lat = BKK.lat,
  lng = BKK.lng,
  error,
}: ShadowProps) {
  const [playing, setPlaying] = useState(false);
  const latest = useRef({ date, onDate });
  latest.current = { date, onDate };
  const w = wall(date);
  const [y, mo, day] = [w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate()];
  const min = minutesOf(date);
  const sun = sunPosition(date, lat, lng);
  const alt = (sun.altitudeRad * 180) / Math.PI;
  const az = (sun.azimuthRad * 180) / Math.PI;

  useEffect(() => {
    if (!on) setPlaying(false);
  }, [on]);

  useEffect(() => {
    if (!playing) return;
    const { onDate } = latest.current;
    const start = minutesOf(latest.current.date);
    const from = start >= END_MIN ? START_MIN : start;
    const t0 = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const m = from + ((now - t0) / DAY_MS) * (END_MIN - START_MIN);
      if (m >= END_MIN) {
        onDate(fromParts(y, mo, day, END_MIN));
        setPlaying(false);
        return;
      }
      onDate(fromParts(y, mo, day, Math.round(m)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, y, mo, day]);

  return (
    <div className="shadow-controls">
      <label className="toggle">
        <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} /> Show
        shadows
      </label>
      {on && error && <p className="callout warn">{error}</p>}
      {on && (
        <>
          <label>
            Date{' '}
            <input
              type="date"
              value={dateText(date)}
              onChange={(e) => {
                const [yy, mm, dd] = e.target.value.split('-').map(Number);
                if (yy) onDate(fromParts(yy, mm, dd, min));
              }}
            />
          </label>
          <label>
            Time {clock(min)}
            <input
              type="range"
              min={0}
              max={1439}
              step={5}
              value={min}
              aria-valuetext={clock(min)}
              onChange={(e) => {
                setPlaying(false);
                onDate(fromParts(y, mo, day, Number(e.target.value)));
              }}
            />
          </label>
          <div className="shadow-presets">
            {PRESET_DAYS.map(([label, m, d]) =>
              PRESET_HOURS.map((h) => (
                <button
                  type="button"
                  key={`${label}${h}`}
                  onClick={() => {
                    setPlaying(false);
                    onDate(fromParts(y, m, d, h * 60));
                  }}
                >
                  {label} {h}:00
                </button>
              )),
            )}
          </div>
          <button type="button" onClick={() => setPlaying(!playing)}>
            {playing ? 'Pause' : 'Play a day'}
          </button>
          <p>
            {alt > 0
              ? `Sun altitude ${alt.toFixed(0)}°, azimuth ${az.toFixed(0)}° (clockwise from north).`
              : 'The sun is below the horizon.'}
          </p>
        </>
      )}
    </div>
  );
}
