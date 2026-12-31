/** How the rooms sound, before and after, side by side. Each line is one room, from its lowest note
 * to its highest. What counts is how close the lines lie, so they need no names until one is touched. */
import { useId, useState, type PointerEvent } from 'react';
import { cn } from '@/lib/utils';
import { NOTES, part, toneOf, unlike, type RoomSound } from './sound';

const WIDTH = 160;
const HEIGHT = 96;
/** Decibels above and below the middle. */
const REACH = 14;
const BANDS = 25;
const x = (band: number) => (band / (BANDS - 1)) * WIDTH;
/** What a speaker cannot play leaves the picture at the bottom. */
const y = (db: number) => HEIGHT / 2 - (Math.max(-2 * REACH, db) / REACH) * (HEIGHT / 2);

export function SoundPicture({ rooms, matched }: { rooms: RoomSound[]; matched: boolean }) {
  const id = useId();
  const [near, setNear] = useState<string | null>(null);
  const known = rooms.filter((r) => r.measured && r.sound.length > BANDS);
  if (known.length < 2) return null;
  const sides = [
    { name: 'As they were', lines: known.map((r) => toneOf(r.sound)), now: !matched },
    { name: 'Matched', lines: known.map((r) => toneOf(r.on ? r.after : r.sound)), now: matched },
  ];
  const [was, is] = sides.map((s) => unlike(s.lines));
  const point = (lines: number[][]) => (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const band = Math.round(((e.clientX - r.left) / r.width) * (BANDS - 1));
    const at = ((e.clientY - r.top) / r.height) * HEIGHT;
    const far = lines.map((l) => Math.abs(y(l[Math.max(0, Math.min(BANDS - 1, band))]) - at));
    setNear(known[far.indexOf(Math.min(...far))].id);
  };
  return (
    <figure className="mt-1" aria-labelledby={id}>
      <div className="grid grid-cols-2 gap-3">
        {sides.map((s) => (
          <div key={s.name}>
            <p className={cn('mb-1.5 text-[13px]', s.now ? 'font-medium' : 'text-muted-foreground')}>{s.name}</p>
            <svg
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              aria-hidden
              className="block w-full touch-pan-y overflow-hidden rounded-lg bg-secondary"
              onPointerMove={point(s.lines)}
              onPointerDown={point(s.lines)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && setNear(null)}
            >
              <line x1={0} x2={WIDTH} y1={HEIGHT / 2} y2={HEIGHT / 2} stroke="var(--border-color)" />
              {s.lines.map((l, i) => {
                const lit = near === known[i].id;
                return (
                  <path
                    key={known[i].id}
                    d={l.slice(0, BANDS).map((db, b) => `${b ? 'L' : 'M'}${x(b).toFixed(1)} ${y(db).toFixed(1)}`).join('')}
                    fill="none"
                    stroke="var(--text-primary)"
                    strokeWidth={lit ? 2.5 : 1.5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    opacity={near === null ? 0.5 : lit ? 1 : 0.18}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </svg>
            <p aria-hidden className="mt-1 flex justify-between text-[11px] text-muted-foreground">
              <span>Low</span>
              <span>High</span>
            </p>
          </div>
        ))}
      </div>
      <figcaption id={id} className="mt-2 min-h-9 text-[13px] leading-[18px] text-muted-foreground">
        {near ? known.find((r) => r.id === near)?.name : `Each line is one room, from low notes to high ones. They differ by ${was.toFixed(1)} dB, and by ${is.toFixed(1)} dB when matched.`}
      </figcaption>
      <details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-md text-[13px] text-muted-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-foreground">As a table</summary>
        <table className="w-full text-[13px] tabular-nums">
          <caption className="sr-only">Decibels against each room&rsquo;s own middle, before and after</caption>
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1.5 font-medium">Room</th>
              {NOTES.map(([n]) => <th key={n} className="py-1.5 text-right font-medium">{n}</th>)}
            </tr>
          </thead>
          <tbody>
            {known.map((r, i) => (
              <tr key={r.id} className="border-t border-border">
                <td className="py-1.5 pr-2 [overflow-wrap:anywhere]">{r.name}</td>
                {NOTES.map(([n, from, to]) => <td key={n} className="py-1.5 text-right">{sides.map((s) => (part(s.lines[i], from, to) + 0).toFixed(0).replace('-0', '0').replace('-', '\u2212')).join(' \u2192 ')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
