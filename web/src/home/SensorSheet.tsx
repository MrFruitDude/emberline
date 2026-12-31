import { SheetFrame } from '@/components/Sheet';
import * as m from './model';
import { Past } from './Past';

export function SensorSheet({ sensor: s }: { sensor: m.Sensor }) {
  return (
    <SheetFrame title={s.name} tone={s.reachable ? (s.motion?.on ? 'up' : 'none') : 'down'} about={m.sensorState(s)}>
      {s.battery !== null && s.battery <= 15 && <p className="mb-5 rounded-xl bg-[var(--bg-quinary)] px-4 py-3 text-center text-[14px] leading-5">Its battery is nearly empty.</p>}
      <div className="grid grid-cols-1 gap-7">
        {s.temperature && <Past title="Temperature" series={{ id: `hue.${s.temperature.id}.temperature` }} say={m.degrees} />}
        {s.motion && <Past title="Movement" series={{ id: `hue.${s.motion.id}.motion` }} say={(n) => (n === 0 ? 'None' : n === 1 ? 'Seen' : `${Math.round(n * 100)}%`)} floor={0} most={(n) => (n ? 'Movement was seen' : 'No movement in this time')} />}
        {!s.temperature && !s.motion && <p className="py-4 text-center text-[14px] leading-5 text-balance text-muted-foreground">What it does is set in the Hue app. A rule can also start when it is pressed.</p>}
      </div>
    </SheetFrame>
  );
}
