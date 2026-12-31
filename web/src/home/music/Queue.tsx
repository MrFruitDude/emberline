import { GripVertical, Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/obsidian/button';
import type { Home } from '@/lib/home';
import { cn } from '@/lib/utils';
import * as act from '../actions';
import * as m from '../model';
import { Art } from './Art';
import { GONE, Note, Waiting } from './parts';
import { useQueue, type QueueAnswer } from './Playing';

/** Every row is this high, so a row that is dragged knows how many it has passed. */
const ROW = 60;

export function Queue({ home }: { home: Home }) {
  const { data, failed } = useQueue(home);
  const now = m.nowPlaying(home);
  if (!data) return failed ? <Note>{GONE}</Note> : <Waiting />;
  if (now.source === 'spotify') return <Note>This music was started in the Spotify app, and its queue is there too.</Note>;
  const next = data.rows.slice(data.now + 1);
  return (
    <>
      <div className="flex min-h-11 items-center justify-between text-[13px] font-medium text-muted-foreground">
        <h3>{next.length ? `Next, ${next.length} ${next.length === 1 ? 'item' : 'items'}` : 'Next'}</h3>
        {next.length > 0 && (
          <Button variant="ghost" className="-mr-3 h-11 text-muted-foreground" onClick={() => void act.changeQueue({ op: 'clear' })}>
            Clear
          </Button>
        )}
      </div>
      {next.length ? <Rows rows={next} offset={data.now + 1} /> : <Note>Nothing comes after this. Add something from the library.</Note>}
      <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
        <span>
          <span className="block text-[15px] font-medium">Crossfade</span>
          <span className="text-[13px] text-muted-foreground">Songs blend into each other</span>
        </span>
        <span className="flex items-center">
          <Button variant="secondary" size="icon" className="press size-11" aria-label="Shorter crossfade" disabled={now.crossfade <= 0} onClick={() => void act.crossfade(Math.max(0, Math.round(now.crossfade) - 1))}>
            <Minus aria-hidden />
          </Button>
          <output className="w-14 text-center text-[15px] font-medium tabular-nums">{now.crossfade ? `${Math.round(now.crossfade)} s` : 'Off'}</output>
          <Button variant="secondary" size="icon" className="press size-11" aria-label="Longer crossfade" disabled={now.crossfade >= 12} onClick={() => void act.crossfade(Math.min(12, Math.round(now.crossfade) + 1))}>
            <Plus aria-hidden />
          </Button>
        </span>
      </div>
    </>
  );
}

function Rows({ rows, offset }: { rows: QueueAnswer['rows']; offset: number }) {
  // The order as it was just made, until the server's own arrives.
  const [mine, setMine] = useState<QueueAnswer['rows'] | null>(null);
  const [drag, setDrag] = useState<{ id: number; from: number; by: number } | null>(null);
  const start = useRef(0);
  useEffect(() => setMine(null), [rows]);
  const list = mine ?? rows;
  const target = drag ? Math.min(list.length - 1, Math.max(0, drag.from + Math.round(drag.by / ROW))) : -1;

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= list.length) return;
    const next = [...list];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    setMine(next);
    void act.changeQueue({ op: 'move', id: row.id, to: offset + to }).then((ok) => !ok && setMine(null));
  };

  return (
    <ul>
      {list.map(({ id, item }, at) => {
        const held = drag?.id === id;
        // The others make room while one is dragged past them.
        const shift = !drag || held ? 0 : at > drag.from && at <= target ? -ROW : at < drag.from && at >= target ? ROW : 0;
        return (
          <li
            key={id}
            className={cn('relative flex items-center gap-1', held ? 'z-10 rounded-xl bg-card shadow-(--floating-shadow)' : drag && 'transition-transform duration-200 ease-(--ease-out-strong)')}
            style={{ height: ROW, transform: `translateY(${held ? drag.by : shift}px)` }}
          >
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-foreground"
              aria-label={`Play ${item.title}`}
              onClick={() => void act.changeQueue({ op: 'go', id })}
            >
              <Art src={item.art} kind={item.kind} className="size-11" />
              <span className="grid min-w-0 gap-0.5">
                <span className="truncate text-[15px] leading-5 font-medium">{item.title}</span>
                <span className="truncate text-[13px] leading-[18px] text-muted-foreground">{item.artists}</span>
              </span>
            </button>
            <Button variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label={`Remove ${item.title}`} onClick={() => void act.changeQueue({ op: 'remove', id })}>
              <X aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="-mr-2 size-11 cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
              aria-label={`Move ${item.title}. Use the arrow keys.`}
              onKeyDown={(e) => {
                const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
                if (!by) return;
                e.preventDefault();
                move(at, at + by);
              }}
              onPointerDown={(e) => {
                if (e.button) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                start.current = e.clientY;
                setDrag({ id, from: at, by: 0 });
              }}
              onPointerMove={(e) => held && setDrag({ ...drag, by: e.clientY - start.current })}
              onPointerUp={() => {
                if (held) move(at, target);
                setDrag(null);
              }}
              onPointerCancel={() => setDrag(null)}
            >
              <GripVertical aria-hidden />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
