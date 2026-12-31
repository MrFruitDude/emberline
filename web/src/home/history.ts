/** Turns what the home remembers into lines for a chart. No I/O. */
import type { Step } from '@/components/Trend';

/** What the server sends: a value from `at_ms` until the next point, and none while nothing was known.
 * Of many changes it sends averages, where a switch becomes the share of the time it was on. */
export interface Point {
  at_ms: number;
  number?: number;
  on?: boolean;
  /** The lowest and highest value behind an average. */
  low?: number;
  high?: number;
}

const plain = (p: Point) => p.number ?? (p.on === undefined ? null : Number(p.on));

export const stepsOf = (points: Point[]): Step[] => points.map((p) => ({ at: p.at_ms, value: plain(p), ...(p.low !== undefined && { low: p.low, high: p.high }) }));

/** How bright a lamp was: 0 while it was off, and 100 for a plug, which has no brightness. */
export function lampSteps(on: Point[], level: Point[]): Step[] {
  const out: Step[] = [];
  let lit: number | null = null;
  let bright: number | null = null;
  const all = [...on.map((p) => ({ ...p, is: 'on' as const })), ...level.map((p) => ({ ...p, is: 'level' as const }))].sort((a, b) => a.at_ms - b.at_ms);
  all.forEach((p, i) => {
    if (p.is === 'on') lit = plain(p);
    else bright = plain(p);
    // Both change at once when a lamp is switched on.
    if (all[i + 1]?.at_ms === p.at_ms) return;
    const value = lit === null ? null : lit * (bright ?? 100);
    if (out.length === 0 || out[out.length - 1].value !== value) out.push({ at: p.at_ms, value });
  });
  return out;
}

export type Range = 'day' | 'week' | 'month' | 'year';
export const RANGES = [
  ['day', 'Day'],
  ['week', 'Week'],
  ['month', 'Month'],
  ['year', 'Year'],
] as const;
const DAY = 24 * 3600e3;
const LENGTH: Record<Range, number> = { day: DAY, week: 7 * DAY, month: 30 * DAY, year: 365 * DAY };

/** The time a chart covers, up to a round moment, so that opening it again asks for the same. */
export function stretch(range: Range, now: number) {
  const round = range === 'day' ? 600e3 : range === 'week' ? 3600e3 : 6 * 3600e3;
  const to = Math.ceil(now / round) * round;
  return { from: to - LENGTH[range], to };
}

const start = (at: number, unit: 'hour' | 'day' | 'month') => {
  const d = new Date(at);
  d.setMinutes(0, 0, 0);
  if (unit !== 'hour') d.setHours(0);
  if (unit === 'month') d.setDate(1);
  return d;
};

/** Moments that people count in: every six hours, every day, every week or every other month. */
export function marksFor(range: Range, from: number, to: number) {
  const out: { at: number; text: string }[] = [];
  const say = (d: Date, how: Intl.DateTimeFormatOptions) => out.push({ at: d.getTime(), text: d.toLocaleString('en-CA', { hour12: false, ...how }) });
  const d = start(from, range === 'day' ? 'hour' : range === 'year' ? 'month' : 'day');
  while (d.getTime() <= to) {
    if (d.getTime() >= from) {
      if (range === 'day' && d.getHours() % 6 === 0) say(d, { hour: '2-digit', minute: '2-digit' });
      if (range === 'week') say(d, { weekday: 'short' });
      if (range === 'month' && d.getDay() === 1) say(d, { month: 'short', day: 'numeric' });
      if (range === 'year' && d.getMonth() % 2 === 0) say(d, { month: 'short' });
    }
    if (range === 'day') d.setHours(d.getHours() + 1);
    else if (range === 'year') d.setMonth(d.getMonth() + 1);
    else d.setDate(d.getDate() + 1);
  }
  return out;
}

export const momentIn = (range: Range, at: number) =>
  new Date(at).toLocaleString('en-CA', {
    hour12: false,
    ...(range === 'year' ? {} : { hour: '2-digit', minute: '2-digit' }),
    ...(range === 'day' ? {} : range === 'week' ? { weekday: 'short' } : { month: 'short', day: 'numeric' }),
  });
