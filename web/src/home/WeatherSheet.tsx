import { useState } from 'react';
import { Choice, LABEL } from '@/components/bits';
import { SheetFrame } from '@/components/Sheet';
import type { Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import * as m from './model';
import { Past } from './Past';

const READINGS = [
  ['temperature', 'Warmth'],
  ['wind', 'Wind'],
  ['humidity', 'Humidity'],
  ['cloud', 'Clouds'],
] as const;
type Reading = (typeof READINGS)[number][0];
const SAY: Record<Reading, (n: number) => string> = {
  temperature: m.degrees,
  wind: (n) => `${Math.round(n)} km/h`,
  humidity: (n) => `${Math.round(n)}%`,
  cloud: (n) => `${Math.round(n)}%`,
};

export function WeatherSheet({ home }: { home: Home }) {
  const [reading, setReading] = useState<Reading>('temperature');
  const { data } = useFetched<m.Hour[]>('/api/forecast', m.val(home, 'weather.temperature'));
  const now = m.outside(home);
  const facts = m.weatherFacts(home);
  return (
    <SheetFrame title={now.temperature === null ? 'Outside' : `${m.degrees(now.temperature)} outside`} about={now.sky && now.sky[0].toUpperCase() + now.sky.slice(1)}>
      <dl className="grid grid-cols-2 gap-x-6 text-[15px]">
        {facts.map(([name, value]) => (
          <div key={name} className="flex items-baseline justify-between gap-2 border-t border-border py-2.5">
            <dt className="text-[13px] text-muted-foreground">{name}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {data && data.length > 0 && (
        <section className="mt-6">
          <h3 className={LABEL}>The next days</h3>
          <ul className="mt-1">
            {m.byDay(data).map((d) => (
              <li key={d.day} className="flex items-baseline justify-between gap-4 border-t border-border py-3 first:border-t-0">
                <span className="grid gap-0.5">
                  <span className="text-[15px] font-medium">{d.day}</span>
                  <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">
                    {d.sky}
                    {d.wet >= 0.1 && `, ${d.wet.toFixed(1)} mm`}
                  </span>
                </span>
                <span className="text-[15px] whitespace-nowrap tabular-nums">
                  {m.degrees(Math.round(d.low))} to {m.degrees(Math.round(d.high))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-6 grid gap-3 border-t border-border pt-5">
        <Choice label="Reading" options={READINGS} value={reading} onChange={setReading} className="[&_label]:text-[13px]" />
        <Past key={reading} title={reading === 'temperature' ? 'Temperature so far' : `${READINGS.find(([r]) => r === reading)?.[1]} so far`} series={{ id: `weather.${reading}` }} say={SAY[reading]} floor={reading === 'temperature' ? undefined : 0} />
      </div>
      <p className="mt-5 text-[13px] text-muted-foreground">Weather from MET Norway</p>
    </SheetFrame>
  );
}
