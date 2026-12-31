/** The card that slides up. On a phone it floats over the page like a setup card and can be thrown
 * away; on a wide screen it comes from the side, like the panel's detail sheet. Its springs start
 * from wherever the card is, so it can be caught at any moment. */
import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls } from 'motion/react';
import { X } from 'lucide-react';
import { createContext, use, useCallback, useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { Dot } from '@/components/Dot';
import { Notice } from '@/components/Notice';
import { cn } from '@/lib/utils';

const wide = matchMedia('(min-width: 64rem)');
const still = matchMedia('(prefers-reduced-motion: reduce)');

interface Handle {
  close: () => void;
  grip: {
    onPointerDown: (e: PointerEvent<HTMLElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLElement>) => void;
    onPointerUp: (e: PointerEvent<HTMLElement>) => void;
    onPointerCancel: (e: PointerEvent<HTMLElement>) => void;
  };
}
const Context = createContext<Handle | null>(null);
export const useSheet = () => use(Context) as Handle;

export function Sheet({ onClosed, tall, children }: { onClosed: () => void; /** Always full height, and wider beside the page. */ tall?: boolean; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  /** 0 is open, 1 is gone. */
  const away = useMotionValue(1);
  const run = useRef<AnimationPlaybackControls | null>(null);
  const closing = useRef(false);
  const drag = useRef<{ at: number; from: number; trail: [number, number][] } | null>(null);

  const reach = useCallback(() => {
    const el = card.current;
    if (!el) return 1;
    return wide.matches ? el.offsetWidth + 24 : innerHeight - el.offsetTop + 16;
  }, []);
  const transform = useTransform(away, (v) => {
    if (still.matches) return 'none';
    return wide.matches ? `translateX(${v * reach()}px)` : `translateY(${v * reach()}px)`;
  });
  const fade = useTransform(away, (v) => 1 - Math.min(1, Math.max(0, v)));
  const opacity = useTransform(away, (v) => (still.matches ? 1 - v : 1));

  const go = useCallback(
    (to: 0 | 1, velocity?: number) => {
      run.current?.stop();
      if (still.matches) {
        run.current = animate(away, to, { duration: 0.16 });
      } else {
        const speed = velocity ?? away.getVelocity();
        run.current = animate(away, to, { type: 'spring', stiffness: 260, damping: to ? 34 : 28, velocity: speed, restDelta: 0.001 });
      }
      return run.current;
    },
    [away]
  );

  const close = useCallback(
    (velocity?: number) => {
      if (closing.current) return;
      closing.current = true;
      void go(1, velocity).finished.then(() => {
        if (!closing.current) return;
        dialog.current?.close();
        onClosed();
      });
    },
    [go, onClosed]
  );

  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.querySelector('h2')?.focus({ preventScroll: true });
    go(0);
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = before;
    };
  }, [go]);

  const along = (e: PointerEvent) => (wide.matches ? e.clientX : e.clientY);
  const letGo = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const [t0, p0] = d.trail[0];
    const [t1, p1] = d.trail[d.trail.length - 1];
    const speed = t1 > t0 && e.timeStamp - t1 < 80 ? (p1 - p0) / (t1 - t0) : 0;
    const size = reach();
    const lands = away.get() * size + speed * 200;
    if (lands > size * 0.35) close((speed * 1000) / size);
    else go(0, (speed * 1000) / size);
  };

  const handle: Handle = {
    close: () => close(),
    grip: {
      onPointerDown: (e) => {
        if (e.button || (e.target as Element).closest('button') || closing.current) return;
        run.current?.stop();
        drag.current = { at: along(e), from: away.get() * reach(), trail: [[e.timeStamp, along(e)]] };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e) => {
        const d = drag.current;
        if (!d) return;
        const to = d.from + along(e) - d.at;
        // Past fully open it gives a little, and resists more and more.
        away.set((to < 0 ? (to * 60) / (60 - to) : to) / reach());
        d.trail.push([e.timeStamp, along(e)]);
        if (d.trail.length > 6) d.trail.shift();
      },
      onPointerUp: letGo,
      onPointerCancel: letGo,
    },
  };

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="sheet-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <motion.div className="absolute inset-0 bg-(--scrim)" style={{ opacity: fade }} onClick={() => close()} />
      <motion.div
        ref={card}
        style={{ transform, opacity }}
        className={cn(
          'absolute flex flex-col overflow-hidden bg-card text-card-foreground shadow-(--floating-shadow) will-change-transform',
          'inset-x-2 bottom-[max(0.5rem,calc(env(safe-area-inset-bottom)-0.75rem))] mx-auto max-h-[calc(100%-3rem-env(safe-area-inset-top))] max-w-[420px] rounded-[40px]',
          'lg:inset-x-auto lg:inset-y-3 lg:right-3 lg:mx-0 lg:h-auto lg:max-h-none lg:w-[420px] lg:rounded-[24px]',
          tall && 'h-full lg:w-[560px] lg:max-w-[560px]'
        )}
      >
        <Context value={handle}>{children}</Context>
      </motion.div>
      <Notice />
    </dialog>
  );
}

/** What every sheet has: its name, the thing itself, one line about it, then its controls. */
export function SheetFrame({
  title,
  stage,
  about,
  tone,
  bar,
  viewKey,
  children,
  footer,
}: {
  title: string;
  stage?: ReactNode;
  about?: ReactNode;
  tone?: 'up' | 'down' | 'none';
  /** Stays in place above what scrolls. */
  bar?: ReactNode;
  /** Another value means another place, which starts at its top. */
  viewKey?: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const { close, grip } = useSheet();
  const body = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [viewKey]);
  // One card that takes the place of another has to take the focus too.
  useEffect(() => {
    if (document.activeElement === document.body) head.current?.focus({ preventScroll: true });
  }, []);
  return (
    <>
      <div className="relative shrink-0 cursor-grab touch-none px-16 pt-7 text-center lg:pt-8" {...grip}>
        <h2 ref={head} id="sheet-title" tabIndex={-1} className="text-[28px] leading-8 font-semibold tracking-[-0.03em] text-balance [overflow-wrap:anywhere]">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={close}
          className="group/close absolute top-4 right-4 grid size-11 place-items-center rounded-full outline-none"
        >
          <span className="press grid size-8 place-items-center rounded-full bg-secondary text-muted-foreground transition-colors group-hover/close:bg-accent group-hover/close:text-foreground group-focus-visible/close:ring-2 group-focus-visible/close:ring-foreground">
            <X className="size-4" strokeWidth={2.2} aria-hidden />
          </span>
        </button>
      </div>
      {bar && <div className="shrink-0 px-6 pt-4">{bar}</div>}
      <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6">
        {stage && (
          <div className="grid cursor-grab touch-none justify-items-center" {...grip}>
            {stage}
          </div>
        )}
        {about && (
          <p
            aria-live="polite"
            className={cn('mx-auto mb-6 flex max-w-[34ch] items-center justify-center gap-2 text-center text-[13px] leading-[18px] text-balance text-muted-foreground', !stage && 'mt-2')}
          >
            <span>
              {tone && <Dot tone={tone} className="mr-2 mb-0.5 inline-block" />}
              {about}
            </span>
          </p>
        )}
        {children}
      </div>
      {footer && <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-6 py-3 lg:py-4">{footer}</div>}
    </>
  );
}
