import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/obsidian/button';

/** A number with a button on each side. */
export function Stepper({ label, value, step, min, max, say, onChange }: { label: string; value: number; step: number; min: number; max: number; say: (n: number) => string; onChange: (n: number) => void }) {
  const to = (n: number) => onChange(Math.min(max, Math.max(min, Math.round(n / step) * step)));
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-2">
      <Button type="button" variant="secondary" size="icon" className="press size-11" aria-label={`${label}: less`} disabled={value <= min} onClick={() => to(value - step)}>
        <Minus aria-hidden />
      </Button>
      <output aria-live="polite" className="min-w-0 text-center text-[16px] font-medium tabular-nums">
        {say(value)}
      </output>
      <Button type="button" variant="secondary" size="icon" className="press size-11" aria-label={`${label}: more`} disabled={value >= max} onClick={() => to(value + step)}>
        <Plus aria-hidden />
      </Button>
    </div>
  );
}
