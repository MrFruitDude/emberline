/** Small pieces that several cards share. */
import { ChevronRight } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/obsidian/button';
import { Skeleton } from '@/components/obsidian/skeleton';
import type { Fetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';

export const FIELD =
  'h-12 min-w-0 rounded-xl bg-secondary px-4 text-[16px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-foreground';
export const LABEL = 'text-[13px] font-medium text-muted-foreground';
export const PILL = 'press h-13 w-full rounded-full text-[17px] tracking-[-0.015em]';

export const Note = ({ children }: { children: ReactNode }) => (
  <p className="mx-auto max-w-[34ch] py-12 text-center text-[14px] leading-5 text-balance text-muted-foreground">{children}</p>
);

/** Shows after a moment by itself, so an answer that takes long is not mistaken for an empty one. */
const Slow = () => <p className="slow mt-4 text-center text-[13px] text-muted-foreground">Your home is taking long to answer.</p>;

export const Waiting = ({ pictures }: { pictures?: boolean }) => (
  <div role="status" aria-label="Loading">
    <div aria-hidden className={cn('grid py-3', pictures ? 'gap-4' : 'gap-5')}>
      {[62, 44, 70].map((w) => (
        <div key={w} className="flex items-center gap-3">
          {pictures && <Skeleton className="size-11 rounded-lg" />}
          <Skeleton className="h-4" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
    <Slow />
  </div>
);

/** What a card shows until its answer is there: that it waits, or that it could not be read. */
export function Unread({ of, pictures }: { of: Pick<Fetched<unknown>, 'failed' | 'busy' | 'again'>; pictures?: boolean }) {
  if (!of.failed || of.busy) return <Waiting pictures={pictures} />;
  return (
    <div className="grid justify-items-center gap-3 py-10 text-center">
      <p className="max-w-[34ch] text-[14px] leading-5 text-balance text-muted-foreground">Your home did not answer.</p>
      <Button variant="outline" className="press h-11 rounded-full px-5 text-[14px]" onClick={of.again}>
        Try again
      </Button>
    </div>
  );
}

/** One of a few. Real radio buttons underneath, so arrow keys and screen readers work. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: readonly (readonly [value: T, text: string])[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={cn('grid auto-cols-fr grid-flow-col rounded-[10px] bg-secondary p-[3px]', className)}>
      <legend className="sr-only">{label}</legend>
      {options.map(([v, text]) => (
        <label
          key={v}
          className={cn(
            'relative grid h-11 min-w-0 cursor-pointer place-items-center rounded-lg px-1.5 text-center text-[14px] leading-4 font-medium text-muted-foreground transition-colors duration-200 has-focus-visible:ring-2 has-focus-visible:ring-foreground',
            v === value && 'bg-card text-foreground shadow-ring dark:bg-accent'
          )}
        >
          <input type="radio" name={name} value={v} checked={v === value} onChange={() => onChange(v)} className="absolute inset-0 cursor-pointer opacity-0" />
          <span className="max-w-full [overflow-wrap:anywhere]">{text}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Settings that are rarely needed, behind their name. */
export function Fold({ title, aside, children, open }: { title: string; aside?: ReactNode; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group/fold border-t border-border">
      <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 rounded-lg text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-foreground [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{title}</span>
        <span className="min-w-0 text-right text-[13px] font-normal text-muted-foreground tabular-nums">{aside}</span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground/60 transition-transform duration-200 group-open/fold:rotate-90" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}

/** For what cannot be brought back: it asks a second time. */
export function Sure({ text, sure, onSure, className }: { text: string; sure: string; onSure: () => void; className?: string }) {
  const [asked, setAsked] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      className={cn('h-auto min-h-11 max-w-full px-3 text-[14px] whitespace-normal', asked && 'text-status-down', className)}
      onBlur={() => setAsked(false)}
      onClick={() => (asked ? onSure() : setAsked(true))}
    >
      <span className="[overflow-wrap:anywhere]">{asked ? sure : text}</span>
    </Button>
  );
}
