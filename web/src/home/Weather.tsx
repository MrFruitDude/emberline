import { ActivityBars, type ActivitySlot } from '@/components/obsidian/activity-bars';
import { clock, degrees, sky, spells, type Hour } from './model';

/** The next 24 hours: one bar an hour, as high as it is warm, dark where it is wet. */
export default function Weather({ hours }: { hours: Hour[] }) {
  const low = Math.min(...hours.map((h) => h.temperature));
  const high = Math.max(...hours.map((h) => h.temperature));
  const slots = hours.map((h): ActivitySlot => {
    const wet = (h.rain ?? 0) >= 0.1;
    return {
      level: wet ? 'wet' : 'dry',
      size: 0.28 + 0.72 * (high === low ? 0.5 : (h.temperature - low) / (high - low)),
      description: `${clock(h.time)}, ${degrees(Math.round(h.temperature))}, ${sky(h.symbol)}${wet ? `, ${(h.rain as number).toFixed(1)} mm` : ''}`,
    };
  });
  return (
    <>
      <ActivityBars slots={slots} height={72} label="Temperature in the next 24 hours" className="px-[18px]" />
      <ul className="mt-5">
        {spells(hours).map((s) => (
          <li key={s.start} className="flex items-baseline justify-between gap-4 border-t border-border px-[18px] py-3">
            <span className="grid gap-0.5">
              <span className="text-[15px] font-medium">{s.sky}</span>
              <span className="text-[13px] text-muted-foreground tabular-nums">
                {s.when}
                {s.wet >= 0.1 && `, ${s.wet.toFixed(1)} mm`}
              </span>
            </span>
            <span className="text-[15px] tabular-nums">
              {Math.round(s.low) === Math.round(s.high)
                ? degrees(Math.round(s.low))
                : `${degrees(Math.round(s.low))} to ${degrees(Math.round(s.high))}`}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
