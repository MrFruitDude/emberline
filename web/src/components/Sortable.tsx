/** A list whose rows can be put in another order: dragged by their grip, or moved with the arrow keys. */
import { GripVertical } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Button } from '@/components/obsidian/button';
import { cn } from '@/lib/utils';

interface Drag {
  id: number;
  from: number;
  by: number;
  /** Where each row began and how high it was when the drag did. */
  tops: number[];
  heights: number[];
}

/** This close to an edge of the card, a drag scrolls it. */
const EDGE = 56;

export function Sortable<T extends { id: number }>({
  items,
  nameOf,
  onMove,
  className,
  children,
}: {
  items: T[];
  nameOf: (item: T) => string;
  /** Answers whether it worked. `list` is the new order. */
  onMove: (item: T, to: number, list: T[]) => Promise<boolean>;
  className?: string;
  children: (item: T, at: number, grip: ReactNode) => ReactNode;
}) {
  // The order as it was just made, until the server's own arrives.
  const [mine, setMine] = useState<T[] | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [said, setSaid] = useState('');
  const start = useRef(0);
  const rows = useRef<HTMLUListElement>(null);
  const keep = useRef<number | null>(null);
  useEffect(() => setMine(null), [items]);
  const list = mine ?? items;

  // The grip that was moved with the keyboard keeps the focus.
  useLayoutEffect(() => {
    if (keep.current === null) return;
    rows.current?.querySelector<HTMLElement>(`[data-grip="${keep.current}"]`)?.focus();
    keep.current = null;
  }, [list]);

  const target = (d: Drag) => {
    const middle = d.tops[d.from] + d.by + d.heights[d.from] / 2;
    const over = d.tops.findIndex((top, i) => middle < top + d.heights[i]);
    return over < 0 ? d.tops.length - 1 : over;
  };
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= list.length) return;
    const next = [...list];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    setMine(next);
    setSaid(`${nameOf(row)} is now ${to + 1} of ${next.length}`);
    void onMove(row, to, next).then((ok) => !ok && setMine(null));
  };
  const over = drag ? target(drag) : -1;

  const grip = (item: T, at: number) => (
    <Button
      variant="ghost"
      size="icon"
      data-grip={item.id}
      className="-mr-2 size-11 cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
      aria-label={`Move ${nameOf(item)}. Use the arrow keys.`}
      onKeyDown={(e) => {
        const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
        if (!by) return;
        e.preventDefault();
        keep.current = item.id;
        move(at, at + by);
      }}
      onPointerDown={(e: PointerEvent<HTMLElement>) => {
        if (e.button || !rows.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = e.clientY;
        const all = [...rows.current.children] as HTMLElement[];
        setDrag({ id: item.id, from: at, by: 0, tops: all.map((r) => r.offsetTop), heights: all.map((r) => r.offsetHeight) });
      }}
      onPointerMove={(e: PointerEvent<HTMLElement>) => {
        if (drag?.id !== item.id) return;
        const card = e.currentTarget.closest('.overflow-y-auto');
        if (card) {
          const box = card.getBoundingClientRect();
          const before = card.scrollTop;
          if (e.clientY < box.top + EDGE) card.scrollTop -= 14;
          else if (e.clientY > box.bottom - EDGE) card.scrollTop += 14;
          start.current -= card.scrollTop - before;
        }
        setDrag({ ...drag, by: e.clientY - start.current });
      }}
      onPointerUp={() => {
        if (drag?.id === item.id) move(drag.from, target(drag));
        setDrag(null);
      }}
      onPointerCancel={() => setDrag(null)}
    >
      <GripVertical aria-hidden />
    </Button>
  );

  return (
    <>
      <ul ref={rows} className={cn('relative', className)}>
        {list.map((item, at) => {
          const held = drag?.id === item.id;
          // The others make room while one is dragged past them.
          const room = drag ? drag.heights[drag.from] : 0;
          const shift = !drag || held ? 0 : at > drag.from && at <= over ? -room : at < drag.from && at >= over ? room : 0;
          return (
            <li
              key={item.id}
              className={cn('relative', held ? 'z-10 rounded-xl bg-card shadow-(--floating-shadow)' : drag && 'transition-transform duration-200 ease-(--ease-out-strong)')}
              style={drag ? { transform: `translateY(${held ? drag.by : shift}px)` } : undefined}
            >
              {children(item, at, grip(item, at))}
            </li>
          );
        })}
      </ul>
      <p role="status" className="sr-only">
        {said}
      </p>
    </>
  );
}
