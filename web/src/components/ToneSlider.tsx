/** A slider over a band of colours, for the white or the colour of a lamp. A real range input lies on
 * top, unseen, for the keyboard and screen readers. */
import { useEffect, useRef, useState } from 'react';

const EVERY_MS = 300;

export function ToneSlider({ label, min, max, step, value, band, say, onChange }: { label: string; min: number; max: number; step: number; /** `null` while the lamp shows something else. */ value: number | null; band: string; say: (n: number) => string; onChange: (n: number) => void }) {
  const [mine, setMine] = useState<number | null>(null);
  const timer = useRef(0);
  const sent = useRef(0);
  const change = useRef(onChange);
  change.current = onChange;
  useEffect(() => setMine(null), [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const now = mine ?? value;
  const move = (n: number) => {
    setMine(n);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => {
        sent.current = performance.now();
        change.current(n);
      },
      Math.max(0, EVERY_MS - (performance.now() - sent.current))
    );
  };
  return (
    <div className="group/tone relative h-11">
      <span aria-hidden className="absolute inset-0 rounded-[10px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]" style={{ background: band }} />
      {now !== null && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-1 w-2.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_0_1.5px_rgb(0_0_0/0.55),0_1px_4px_rgb(0_0_0/0.35)]"
          style={{ left: `calc(10px + (100% - 20px) * ${(now - min) / (max - min)})` }}
        />
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={now ?? Math.round((min + max) / 2 / step) * step}
        aria-label={label}
        aria-valuetext={now === null ? 'Not set' : say(now)}
        onChange={(e) => move(Number(e.target.value))}
        className="absolute inset-0 m-0 h-full w-full cursor-pointer touch-pan-y appearance-none opacity-0"
      />
      <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-[14px] ring-foreground group-has-focus-visible/tone:ring-2" />
    </div>
  );
}
