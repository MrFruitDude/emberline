/** The panel's SegmentMeter, made for a finger: touch it anywhere and it follows. A real range
 * input underneath gives the keyboard and screen readers what they expect. */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

const EVERY_MS = 300;

export function SegmentSlider({
  label,
  value,
  min = 0,
  fill,
  onChange,
  segments = 40,
  className,
}: {
  label: string;
  value: number | null;
  min?: number;
  fill?: string;
  /** Called while it moves, at most a few times a second, and once at the end. */
  onChange: (value: number) => void;
  segments?: number;
  className?: string;
}) {
  const [mine, setMine] = useState<number | null>(null);
  const held = useRef(false);
  const sent = useRef(0);
  const timer = useRef(0);
  const change = useRef(onChange);
  change.current = onChange;

  // Once the home agrees, its value leads again.
  useEffect(() => {
    if (!held.current) setMine(null);
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const now = Math.round(mine ?? value ?? min);
  const move = (next: number) => {
    if (next === now) return;
    setMine(next);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => {
        sent.current = performance.now();
        change.current(next);
      },
      Math.max(0, EVERY_MS - (performance.now() - sent.current))
    );
  };
  const place = (e: React.PointerEvent<HTMLInputElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const part = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    move(Math.round(min + (100 - min) * part));
  };
  const share = ((now - min) / (100 - min)) * 100;
  // Whole segments only: none without a value or at zero, and always one above that.
  const lit = (mine ?? value) === null || now === 0 ? 0 : Math.max(1, Math.round((share / 100) * segments));

  return (
    <div className={cn('group/slider relative h-14 rounded-[10px]', className)}>
      <span
        aria-hidden
        className="segments absolute inset-0 overflow-hidden rounded-[10px]"
        style={{ '--count': segments, '--at': `${(lit / segments) * 100}%`, '--fill': fill } as CSSProperties}
      />
      <input
        type="range"
        min={min}
        max={100}
        value={now}
        aria-label={label}
        aria-valuetext={`${now} percent`}
        onChange={(e) => move(Number(e.target.value))}
        onPointerDown={(e) => {
          if (e.button) return;
          e.preventDefault();
          held.current = true;
          e.currentTarget.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          place(e);
        }}
        onPointerMove={(e) => held.current && place(e)}
        onPointerUp={() => (held.current = false)}
        onPointerCancel={() => (held.current = false)}
        className="absolute inset-0 m-0 h-full w-full cursor-pointer touch-pan-y appearance-none opacity-0"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-1 rounded-[14px] ring-foreground group-has-focus-visible/slider:ring-2"
      />
    </div>
  );
}
