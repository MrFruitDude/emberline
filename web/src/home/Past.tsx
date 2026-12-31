import { useMemo } from 'react';
import { ActivityBars, type ActivitySlot } from '@/components/obsidian/activity-bars';
import { useFetched } from '@/lib/useFetched';
import { clock, evenly, type Point } from './model';

const DAY = 24 * 3600e3;
const PARTS = 48;

/** One reading over the last 24 hours, a bar for every half hour. */
export function Past({ id, label, say, floor }: { id: string; label: string; say: (n: number) => string; floor?: number }) {
  const to = useMemo(() => Math.ceil(Date.now() / 1800e3) * 1800e3, []);
  const { data, failed } = useFetched<Point[]>(`/api/history/${id}?from=${to - DAY}&to=${to}&points=288`);
  const parts = data ? evenly(data, to - DAY, to, PARTS).filter((p) => p.from < Date.now()) : [];
  const known = parts.flatMap((p) => (p.value === null ? [] : [p.value]));
  const low = Math.min(...known, floor ?? Infinity);
  const high = Math.max(...known);
  const slots = parts.map(
    (p): ActivitySlot => ({
      level: p.value === null ? 'none' : 'wet',
      size: p.value === null ? 0.06 : 0.16 + 0.84 * (high === low ? 0.5 : (p.value - low) / (high - low)),
      description: `${clock(p.from)} to ${clock(p.to)}, ${p.value === null ? 'not known' : say(p.value)}`,
    })
  );
  return (
    <section className="grid gap-3">
      <div className="flex items-baseline justify-between text-[13px] font-medium text-muted-foreground">
        <h3>{label}</h3>
        {known.length > 0 && (
          <span className="tabular-nums">
            {say(Math.min(...known))} to {say(high)}
          </span>
        )}
      </div>
      <div className="grid h-14 items-end">
        {known.length > 0 ? (
          <ActivityBars slots={slots} height={56} label={`${label} in the last 24 hours`} />
        ) : (
          (data || failed) && <p className="self-center text-center text-[13px] text-muted-foreground">Nothing was recorded yet.</p>
        )}
      </div>
    </section>
  );
}
