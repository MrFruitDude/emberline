/** The Emberline station: rendered frames of one object, turned by dragging, with its ember as a
 * separate layer of light. It draws only when something changes, so at rest it costs nothing. */
import { useEffect, useRef } from 'react';
import { picture } from '@/components/Thing';
import { cn } from '@/lib/utils';

const FRAMES = 48;
/** Written in by the build: `day-01`, `day-glow-01` and so on. Where the ember cannot be seen, there
 * is no picture of its light. */
declare const __TURNS__: string;
const TURNS = new Set(__TURNS__.split(' '));
const SIDES = ['Front', 'Left side', 'Back', 'Right side'];
const wrap = (n: number) => ((n % FRAMES) + FRAMES) % FRAMES;

class Turntable {
  private theme = '';
  private frames: (HTMLImageElement | undefined)[] = [];
  private glows: (HTMLImageElement | undefined)[] = [];
  private whole = '';
  private shown = '';
  private heat = 0;
  private speed = 0;
  private goal = 0;
  private burning = 0;
  private rolling = 0;
  private readonly ctx: CanvasRenderingContext2D;
  turn = 0;
  onTurn: () => void = () => {};

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly still: MediaQueryList
  ) {
    this.ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  }

  private get(name: string, into: (HTMLImageElement | undefined)[], i: number) {
    const theme = this.theme;
    const img = new Image();
    img.decoding = 'async';
    img.src = picture(name);
    return img.decode().then(
      () => {
        if (theme !== this.theme) return;
        into[i] = img;
        this.paint();
      },
      () => {}
    );
  }

  async load(theme: 'day' | 'night') {
    this.theme = theme;
    this.whole = '';
    this.frames = [];
    this.glows = [];
    await Promise.all([this.get(`station-${theme}`, this.frames, 0), this.get(`station-${theme}-glow`, this.glows, 0)]);
  }

  /** Every other position, nearest first, so a first small turn is already smooth. */
  async loadAll() {
    if (this.whole === this.theme) return;
    const theme = (this.whole = this.theme);
    for (let d = 1; d <= FRAMES / 2 && theme === this.theme; d++) {
      const jobs = [];
      for (const i of new Set([d, wrap(-d)])) {
        const n = String(i).padStart(2, '0');
        if (TURNS.has(`${theme}-${n}`)) jobs.push(this.get(`turn-${theme}-${n}`, this.frames, i));
        if (TURNS.has(`${theme}-glow-${n}`)) jobs.push(this.get(`turn-${theme}-glow-${n}`, this.glows, i));
      }
      await Promise.all(jobs);
    }
  }

  resize(width: number) {
    const w = Math.min(1200, Math.round(width * devicePixelRatio));
    if (!w || w === this.canvas.width) return;
    this.canvas.width = this.canvas.height = w;
    this.shown = '';
    this.paint();
  }

  paint() {
    const want = wrap(Math.round(this.turn));
    let at = -1;
    for (let d = 0; d <= FRAMES / 2 && at < 0; d++) at = [want + d, want - d].map(wrap).find((i) => this.frames[i]) ?? -1;
    const frame = this.frames[at];
    if (!frame) return;
    const w = this.canvas.width;
    const glow = this.glows[at];
    const key = `${this.theme} ${at} ${this.heat.toFixed(3)} ${w} ${Boolean(glow)} ${frame.src}`;
    if (key === this.shown) return;
    this.shown = key;
    const c = this.ctx;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, w, w);
    c.drawImage(frame, 0, 0, w, w);
    if (glow && this.heat > 0.002) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.min(1, this.heat);
      c.drawImage(glow, 0, 0, w, w);
    }
  }

  /** The ember takes a moment to catch, flares a little, then settles. */
  glow(goal: number) {
    if (goal === this.goal) return;
    this.goal = goal;
    if (this.still.matches) {
      this.heat = goal;
      this.paint();
      return;
    }
    if (this.burning) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const k = 33;
      const c = 2 * 0.55 * Math.sqrt(k);
      this.speed += (k * (this.goal - this.heat) - c * this.speed) * dt;
      this.heat = Math.max(0, this.heat + this.speed * dt);
      if (Math.abs(this.goal - this.heat) < 0.003 && Math.abs(this.speed) < 0.02) {
        this.heat = this.goal;
        this.speed = 0;
        this.burning = 0;
      } else this.burning = requestAnimationFrame(step);
      this.paint();
    };
    this.burning = requestAnimationFrame(step);
  }

  to(turn: number) {
    cancelAnimationFrame(this.rolling);
    this.turn = turn;
    this.paint();
    this.onTurn();
  }

  /** Let go: it runs on and slows down like something heavy. `speed` is in positions a second. */
  release(speed: number) {
    if (this.still.matches || Math.abs(speed) < 3) return;
    let last = performance.now();
    const roll = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.turn += speed * dt;
      speed *= Math.exp(-2.6 * dt);
      this.paint();
      if (Math.abs(speed) > 1.5) this.rolling = requestAnimationFrame(roll);
      else this.onTurn();
    };
    this.rolling = requestAnimationFrame(roll);
  }

  stop() {
    cancelAnimationFrame(this.rolling);
    cancelAnimationFrame(this.burning);
    this.burning = 0;
    this.theme = '';
  }
}

export function Station({ ember, className }: { ember: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const table = useRef<Turntable | null>(null);
  const drag = useRef<{ x: number; from: number; trail: [number, number][] } | null>(null);

  useEffect(() => {
    const el = box.current as HTMLDivElement;
    const t = new Turntable(canvas.current as HTMLCanvasElement, matchMedia('(prefers-reduced-motion: reduce)'));
    table.current = t;
    t.onTurn = () => {
      const deg = Math.round((wrap(t.turn) * 360) / FRAMES) % 360;
      el.setAttribute('aria-valuenow', String(deg));
      el.setAttribute('aria-valuetext', SIDES[Math.round(deg / 90) % 4]);
    };
    const dark = matchMedia('(prefers-color-scheme: dark)');
    let idle = 0;
    const load = () => {
      void t.load(dark.matches ? 'night' : 'day').then(() => {
        el.dataset.here = '';
        const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
        if (!saving) idle = window.setTimeout(() => void t.loadAll(), 1200);
      });
    };
    load();
    dark.addEventListener('change', load);
    const watch = new ResizeObserver(() => t.resize(el.clientWidth));
    watch.observe(el);
    return () => {
      clearTimeout(idle);
      dark.removeEventListener('change', load);
      watch.disconnect();
      t.stop();
    };
  }, []);

  useEffect(() => table.current?.glow(ember), [ember]);

  const perPixel = () => (FRAMES * 0.62) / (box.current?.clientWidth || 1);
  const letGo = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const [t0, x0] = d.trail[0];
    const [t1, x1] = d.trail[d.trail.length - 1];
    if (e.type === 'pointerup' && e.timeStamp - t1 < 60 && t1 > t0) {
      table.current?.release(((x1 - x0) / (t1 - t0)) * perPixel() * 1000);
    }
  };

  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="The Emberline station. Turn it with the arrow keys."
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={0}
      aria-valuetext="Front"
      onPointerDown={(e) => {
        const t = table.current;
        if (e.button || !t) return;
        void t.loadAll();
        t.to(t.turn);
        drag.current = { x: e.clientX, from: t.turn, trail: [[e.timeStamp, e.clientX]] };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.trail.push([e.timeStamp, e.clientX]);
        if (d.trail.length > 6) d.trail.shift();
        table.current?.to(d.from + (e.clientX - d.x) * perPixel());
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onKeyDown={(e) => {
        const t = table.current;
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 6, PageDown: -6, Home: 0 }[e.key];
        if (by === undefined || !t) return;
        e.preventDefault();
        void t.loadAll();
        t.to(by ? t.turn + by : 0);
      }}
      className={cn(
        'group/station aspect-square cursor-grab touch-pan-y rounded-[48px] outline-none select-none active:cursor-grabbing',
        'focus-visible:ring-2 focus-visible:ring-foreground/40',
        className
      )}
    >
      <canvas
        ref={canvas}
        width={1200}
        height={1200}
        className="block size-full opacity-0 transition-opacity duration-500 group-data-here/station:opacity-100"
      />
    </div>
  );
}
