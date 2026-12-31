import { useMemo, useState } from 'react';
import { Choice, LABEL, Unread } from '@/components/bits';
import { Trend, type Step } from '@/components/Trend';
import { useFetched } from '@/lib/useFetched';
import { lampSteps, marksFor, momentIn, RANGES, stepsOf, stretch, type Point, type Range } from './history';

interface Drawn {
  points: Point[];
}
const POINTS = 240;

/** A reading over a day, a week, a month or a year. */
export function Past({ title, series, say, floor, most }: { title: string; series: Series; say: (n: number) => string; floor?: number; most?: (n: number) => string }) {
  const [range, setRange] = useState<Range>('day');
  const now = useMemo(() => Date.now(), [range]);
  const { from, to } = stretch(range, now);
  const ask = (id?: string) => (id ? `/api/history/${id}?from=${from}&to=${to}&points=${POINTS}` : null);
  const first = useFetched<Drawn>(ask(series.id));
  const second = useFetched<Drawn>(ask(series.level ?? series.goal));
  const steps: Step[] = first.data ? (series.level ? lampSteps(first.data.points, second.data?.points ?? []) : stepsOf(first.data.points)) : [];
  const goal = series.goal && second.data ? stepsOf(second.data.points) : [];
  const known = steps.some((s) => s.value !== null);
  return (
    <section className="grid grid-cols-1 gap-3">
      <h3 className={LABEL}>{title}</h3>
      <Choice label="How far back" options={RANGES} value={range} onChange={setRange} />
      {!first.data ? (
        <Unread of={first} />
      ) : known ? (
        <Trend
          label={title}
          steps={steps}
          goal={goal.some((s) => s.value !== null) ? { name: 'Wanted', steps: goal } : undefined}
          from={from}
          to={to}
          now={now}
          say={say}
          when={(at) => momentIn(range, at)}
          marks={marksFor(range, from, to)}
          floor={floor}
          most={most}
          // Of a switch it would always be the whole chart.
          band={!most}
          dim={first.busy}
        />
      ) : (
        <p className="py-6 text-center text-[13px] text-muted-foreground">Nothing was recorded in this time.</p>
      )}
    </section>
  );
}

export interface Series {
  id: string;
  /** For a lamp: its brightness, while `id` says whether it was on. */
  level?: string;
  /** What was wanted, beside what was measured. */
  goal?: string;
}
