/** One reading over time, as a line that holds each value until the next one. An average has no such steps:
 * the line goes through the middle of its time, in a pale band from the lowest to the highest value. Touch it, or use the
 * arrow keys, to read it at a moment. The same numbers are in a table below for whoever prefers it. */
import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { cn } from '@/lib/utils';

export interface Step {
  at: number;
  /** `null` while nothing was known. */
  value: number | null;
  /** Behind an average. A real reading has none. */
  low?: number;
  high?: number;
}

/** Round numbers that cover a range, at most four. */
export function ticks(low: number, high: number): number[] {
  const span = high - low || 1;
  const raw = span / 3;
  const ten = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * ten).find((n) => n >= raw) as number;
  const out: number[] = [];
  for (let n = Math.ceil(low / step - 1e-9) * step; n <= high + step * 1e-6; n += step) out.push(Number(n.toFixed(6)));
  return out;
}

/** The value that counted at a moment. */
export const valueAt = (steps: Step[], at: number) => {
  let found: number | null = null;
  for (const s of steps) {
    if (s.at > at) break;
    found = s.value;
  }
  return found;
};

/** Room for the axis at the left. */
const AXIS = 44;
/** The corners of a line, one list for each stretch in which something was known. */
export function stretches(steps: Step[], from: number, end: number, of: (s: Step) => number): [number, number][][] {
  const out: [number, number][][] = [];
  let open = false;
  steps.forEach((s, i) => {
    const at = Math.max(s.at, from);
    const next = Math.min(steps[i + 1]?.at ?? end, end);
    if (s.value === null || next <= at) {
      if (s.value === null) open = false;
      return;
    }
    if (!open) out.push([]);
    const run = out[out.length - 1];
    const goesOn = next < end && steps[i + 1]?.value != null;
    if (s.low === undefined) run.push([at, of(s)], [next, of(s)]);
    else run.push(...(open ? [] : [[at, of(s)] as [number, number]]), [(at + next) / 2, of(s)], ...(goesOn ? [] : [[next, of(s)] as [number, number]]));
    open = true;
  });
  return out;
}

const TOP = 10;
const BOTTOM = 22;

export function Trend({
  label,
  steps,
  goal,
  from,
  to,
  now,
  say,
  when,
  marks,
  floor,
  most = (n) => `At most ${say(n)}`,
  height = 132,
  dim,
  band = true,
}: {
  label: string;
  steps: Step[];
  /** What was wanted at the time, as a dashed line. */
  goal?: { name: string; steps: Step[] };
  from: number;
  to: number;
  now: number;
  say: (n: number) => string;
  when: (at: number) => string;
  /** Moments to name under the chart. */
  marks: { at: number; text: string }[];
  /** The axis begins here, for amounts such as power. The line then has a wash under it. */
  floor?: number;
  /** Tells the highest value in a sentence, for a chart with a floor. */
  most?: (n: number) => string;
  height?: number;
  dim?: boolean;
  /** Whether to show the lowest and highest values behind averages. */
  band?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const id = useId();
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const see = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    see.observe(el);
    return () => see.disconnect();
  }, []);

  const end = Math.min(now, to);
  const all = [...steps, ...(goal?.steps ?? [])].flatMap((s) => (s.value === null ? [] : band ? [s.low ?? s.value, s.high ?? s.value] : [s.value]));
  const seen = steps.flatMap((s) => (s.value === null ? [] : band ? [s.low ?? s.value, s.high ?? s.value] : [s.value]));
  const lowest = Math.min(...all, floor ?? Infinity);
  const highest = Math.max(...all, floor ?? -Infinity);
  // A quiet day should not look like a wild one.
  const pad = Math.max((highest - lowest) * 0.08, floor === undefined ? 0.5 : highest * 0.05, 0.01);
  const low = floor ?? lowest - pad;
  const high = highest + pad;
  const plot = Math.max(1, width - AXIS);
  const x = (t: number) => AXIS + ((Math.min(Math.max(t, from), to) - from) / (to - from)) * plot;
  const y = (v: number) => TOP + (1 - (v - low) / (high - low)) * (height - TOP - BOTTOM);

  const drawn = stretches(steps, from, end, (s) => s.value ?? 0);
  const path = (corners: [number, number][]) => corners.map(([t, v], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const line = (list: [number, number][][]) => list.map(path).join('');
  /** Each stretch by itself, closed down to the floor. */
  const wash = () => drawn.map((c) => `${path(c)}V${y(low)}H${x(c[0][0]).toFixed(1)}Z`).join('');
  /** From the lowest to the highest value behind averages. It has no width at real readings. */
  const spread = () => {
    const under = stretches(steps, from, end, (s) => s.low ?? s.value ?? 0);
    return stretches(steps, from, end, (s) => s.high ?? s.value ?? 0).map((c, i) => `${path([...c, ...under[i].reverse()])}Z`).join('');
  };
  /** Where the line is at a moment. Between the middles of two averages, it is on its way. */
  const heightAt = (t: number) => {
    const c = drawn.find((d) => d[0][0] <= t && d[d.length - 1][0] >= t);
    const i = c?.findIndex((p, k) => k > 0 && p[0] >= t && p[0] > c[k - 1][0]) ?? -1;
    if (!c || i < 1) return null;
    const [[a, v], [b, w]] = [c[i - 1], c[i]];
    return y(v + ((w - v) * (t - a)) / (b - a));
  };

  const point = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(end, Math.max(from, from + ((e.clientX - r.left - AXIS) / Math.max(1, r.width - AXIS)) * (to - from))));
  };
  const read = at === null ? null : valueAt(steps, at);
  const average = at !== null && steps.findLast((s) => s.at <= at)?.low !== undefined;
  const saidOf = (n: number) => `${say(n)}${average && band ? ' on average' : ''}`;
  const wanted = at === null || !goal ? null : valueAt(goal.steps, at);
  const told = at === null ? '' : `${read === null ? 'Not known' : saidOf(read)}, ${when(at)}`;
  const rows = 12;

  return (
    <div className={cn('transition-opacity duration-200', dim && 'opacity-45')}>
      <div ref={box} className="relative select-none">
        {/* The readout has a line of its own, so it never covers the chart or a finger. */}
        <p aria-hidden className="flex h-5 items-baseline justify-between gap-3 text-[13px] leading-5 text-muted-foreground tabular-nums">
          {at !== null ? (
            <>
              <span className="truncate">
                <span className="font-semibold text-foreground">{read === null ? 'Not known' : saidOf(read)}</span>
                {wanted !== null && `, ${goal?.name.toLowerCase()} ${say(wanted)}`}
              </span>
              <span className="shrink-0">{when(at)}</span>
            </>
          ) : (
            <span className="truncate">{floor === undefined ? `${say(Math.min(...seen))} to ${say(Math.max(...seen))}` : most(Math.max(...seen))}</span>
          )}
        </p>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${label}. Move along the time with the arrow keys`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round((((at ?? end) - from) / (to - from)) * 100)}
          aria-valuetext={told || 'Now'}
          className="cursor-crosshair touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-foreground"
          onPointerDown={point}
          onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && point(e)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const step = (to - from) / 48;
            const next = { ArrowLeft: (at ?? end) - step, ArrowRight: (at ?? end) + step, Home: from, End: end }[e.key];
            if (e.key === 'Escape' && at !== null) {
              e.stopPropagation();
              return setAt(null);
            }
            if (next === undefined) return;
            e.preventDefault();
            setAt(Math.min(end, Math.max(from, next)));
          }}
        >
          <svg width={width} height={height} aria-hidden className="block overflow-visible">
            {ticks(low, high).map((t) => (
              <g key={t}>
                <line x1={AXIS} x2={width} y1={y(t)} y2={y(t)} stroke="var(--border-color)" />
                <text x={AXIS - 8} y={y(t) + 4} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                  {say(t)}
                </text>
              </g>
            ))}
            {floor !== undefined && <path d={wash()} fill="var(--text-primary)" opacity={0.1} />}
            {band && steps.some((s) => s.low !== undefined) && <path d={spread()} fill="var(--text-primary)" opacity={0.14} />}
            {goal && <path d={line(stretches(goal.steps, from, end, (s) => s.value ?? 0))} fill="none" stroke="var(--text-tertiary)" strokeWidth={1.5} strokeDasharray="6 4" />}
            <path d={line(drawn)} fill="none" stroke="var(--text-primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {marks.map((m) => (
              <text key={m.at} x={x(m.at)} y={height - 4} textAnchor={x(m.at) > width - 16 ? 'end' : 'middle'} className="fill-muted-foreground text-[11px] tabular-nums">
                {m.text}
              </text>
            ))}
            {at !== null && (
              <>
                <line x1={x(at)} x2={x(at)} y1={TOP} y2={height - BOTTOM} stroke="var(--text-tertiary)" />
                {read !== null && <circle cx={x(at)} cy={heightAt(at) ?? y(read)} r={4.5} fill="var(--text-primary)" stroke="var(--bg-primary)" strokeWidth={2} />}
              </>
            )}
          </svg>
        </div>
      </div>
      {goal && (
        <p className="mt-1 flex gap-4 text-[12px] text-muted-foreground">
          <Key text={label} />
          <Key text={goal.name} dashed />
        </p>
      )}
      <details className="mt-1">
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-md text-[13px] text-muted-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-foreground">
          As a table
        </summary>
        <table className="w-full text-[13px] tabular-nums" aria-labelledby={id}>
          <caption id={id} className="sr-only">
            {label}
          </caption>
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1.5 font-medium">Time</th>
              <th className="py-1.5 text-right font-medium">{label}</th>
              {goal && <th className="py-1.5 text-right font-medium">{goal.name}</th>}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows + 1 }, (_, i) => to - ((to - from) * i) / rows)
              .filter((t) => t <= now)
              .map((t) => {
                const v = valueAt(steps, t);
                const g = goal && valueAt(goal.steps, t);
                return (
                  <tr key={t} className="border-t border-border">
                    <td className="py-1.5">{when(t)}</td>
                    <td className="py-1.5 text-right">{v === null ? 'Not known' : say(v)}</td>
                    {goal && <td className="py-1.5 text-right">{g === null || g === undefined ? 'Not known' : say(g)}</td>}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </details>
    </div>
  );
}

const Key = ({ text, dashed }: { text: string; dashed?: boolean }) => (
  <span className="flex items-center gap-1.5">
    <svg width={18} height={4} aria-hidden>
      <line x1={0} x2={18} y1={2} y2={2} stroke={dashed ? 'var(--text-tertiary)' : 'var(--text-primary)'} strokeWidth={2} strokeDasharray={dashed ? '6 4' : undefined} />
    </svg>
    {text}
  </span>
);
