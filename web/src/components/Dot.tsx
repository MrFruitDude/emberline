import { cn } from '@/lib/utils';

export function Dot({ tone, className }: { tone: 'up' | 'down' | 'none'; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'size-1.5 shrink-0 rounded-full',
        { up: 'bg-status-up', down: 'bg-status-down', none: 'bg-muted-foreground/40' }[tone],
        className
      )}
    />
  );
}
