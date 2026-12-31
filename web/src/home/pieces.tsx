import NumberFlow from '@number-flow/react';
import type { ReactNode } from 'react';

/** How large the picture of a thing is on its card. */
export const STAGE = 'my-1 w-[min(17.5rem,72vw,36vh)]';

/** A slider's name and value above it. */
export function Measure({ label, value, children }: { label: string; value: number; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between text-[13px] font-medium text-muted-foreground">
        <span>{label}</span>
        <NumberFlow className="text-foreground tabular-nums" value={Math.round(value)} suffix="%" />
      </div>
      {children}
    </div>
  );
}
