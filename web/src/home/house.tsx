/** The cards of the home itself: the shopping list, what happened, and the rules. */
import { Check, Play, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/obsidian/button';
import { Skeleton } from '@/components/obsidian/skeleton';
import { SheetFrame } from '@/components/Sheet';
import { Switch } from '@/components/Switch';
import type { Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';
import * as act from './actions';
import * as m from './model';

const FIELD = 'h-12 min-w-0 flex-1 rounded-xl bg-secondary px-4 text-[16px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-foreground';
const Note = ({ children }: { children: string }) => (
  <p className="mx-auto max-w-[32ch] py-14 text-center text-[14px] leading-5 text-balance text-muted-foreground">{children}</p>
);
const Waiting = () => (
  <div aria-hidden className="grid gap-5 py-4">
    {[70, 48, 60].map((w) => (
      <Skeleton key={w} className="h-4" style={{ width: `${w}%` }} />
    ))}
  </div>
);
const GONE = 'This could not be read. Close the card and open it again.';

interface ListItem {
  id: number;
  name: string;
  done: boolean;
}

export function ShoppingSheet({ home }: { home: Home }) {
  const { data, failed } = useFetched<{ items: ListItem[] }>('/api/list', m.val(home, 'list.shopping'));
  const [next, setNext] = useState('');
  // A tick shows at once. The list that follows confirms it.
  const [ticked, setTicked] = useState<Record<number, boolean>>({});
  const items = (data?.items ?? []).map((i) => ({ ...i, done: ticked[i.id] ?? i.done }));
  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const tick = async (i: ListItem) => {
    setTicked((t) => ({ ...t, [i.id]: !i.done }));
    await act.changeList({ id: i.id, done: !i.done });
    setTimeout(() => setTicked(({ [i.id]: _, ...rest }) => rest), 1500);
  };
  return (
    <SheetFrame title="Shopping list">
      <form
        className="mt-5 mb-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const name = next.trim();
          if (name && (await act.changeList({ add: name }))) setNext('');
        }}
      >
        <input
          aria-label="Something to buy"
          placeholder="Add something"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={100}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          className={FIELD}
        />
        <Button size="icon" className="press size-12" aria-label="Add" disabled={!next.trim()}>
          <Plus className="size-5" aria-hidden />
        </Button>
      </form>
      {!data ? (
        failed ? (
          <Note>{GONE}</Note>
        ) : (
          <Waiting />
        )
      ) : items.length === 0 ? (
        <Note>Nothing to buy. What you add here shows on every phone in the home.</Note>
      ) : (
        <>
          <Items items={open} onTick={tick} />
          {done.length > 0 && (
            <>
              <div className="mt-6 flex items-center justify-between text-[13px] font-medium text-muted-foreground">
                <h3>In the basket</h3>
                <Button variant="ghost" className="-mr-3 h-11 text-muted-foreground" onClick={() => void act.changeList({ clear_done: true })}>
                  Clear
                </Button>
              </div>
              <Items items={done} onTick={tick} />
            </>
          )}
        </>
      )}
    </SheetFrame>
  );
}

function Items({ items, onTick }: { items: ListItem[]; onTick: (i: ListItem) => void }) {
  return (
    <ul>
      {items.map((i) => (
        <li key={i.id} className="flex items-center border-t border-border first:border-t-0">
          <button
            type="button"
            role="checkbox"
            aria-checked={i.done}
            onClick={() => onTick(i)}
            className="flex min-h-13 min-w-0 flex-1 items-center gap-3 rounded-lg py-2 text-left text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-foreground"
          >
            <span
              className={cn(
                'grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-200',
                i.done ? 'bg-foreground text-background' : 'shadow-[inset_0_0_0_1.5px_var(--text-tertiary)]'
              )}
            >
              {i.done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
            </span>
            <span className={cn('min-w-0 [overflow-wrap:anywhere]', i.done && 'text-muted-foreground line-through')}>{i.name}</span>
          </button>
          <Button
            variant="ghost"
            size="icon"
            className="-mr-3 size-11 text-muted-foreground"
            aria-label={`Remove ${i.name}`}
            onClick={() => void act.changeList({ id: i.id, remove: true })}
          >
            <X aria-hidden />
          </Button>
        </li>
      ))}
    </ul>
  );
}

interface Told {
  at_ms: number;
  text: string;
}
const PAGE = 40;

export function LogSheet() {
  const [before, setBefore] = useState<number | null>(null);
  const [older, setOlder] = useState<Told[]>([]);
  const { data, failed } = useFetched<Told[]>(`/api/log?limit=${PAGE}${before ? `&before=${before}` : ''}`);
  const all = [...older, ...(data ?? [])].filter((t, i, list) => list.findIndex((o) => o.at_ms === t.at_ms && o.text === t.text) === i);
  const days = new Map<string, Told[]>();
  for (const t of all) {
    const day = m.dayName(t.at_ms);
    days.set(day, [...(days.get(day) ?? []), t]);
  }
  return (
    <SheetFrame title="What happened">
      {all.length === 0 && (data ? <Note>Nothing yet. Lights, heating and rules show here once they change.</Note> : failed ? <Note>{GONE}</Note> : <Waiting />)}
      {[...days].map(([day, told]) => (
        <section key={day} className="mt-6">
          <h3 className="text-[13px] font-medium text-muted-foreground">{day}</h3>
          <ul className="mt-1">
            {told.map((t) => (
              <li key={`${t.at_ms} ${t.text}`} className="flex gap-4 border-t border-border py-2.5 text-[15px] leading-5 first:border-t-0">
                <span className="w-11 shrink-0 text-muted-foreground tabular-nums">{m.clock(t.at_ms)}</span>
                <span className="min-w-0 [overflow-wrap:anywhere]">{t.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {data?.length === PAGE && (
        <Button
          variant="outline"
          className="press mt-5 h-11 w-full rounded-full text-[15px]"
          onClick={() => {
            setOlder(all);
            setBefore(all[all.length - 1].at_ms);
          }}
        >
          Show earlier
        </Button>
      )}
    </SheetFrame>
  );
}

export function RulesSheet({ home }: { home: Home }) {
  const { data, failed } = useFetched<m.RuleItem[]>('/api/rules', m.rulesOn(home).on);
  return (
    <SheetFrame title="Rules" about={data?.length ? 'Things your home does by itself.' : undefined}>
      {!data ? (
        failed ? (
          <Note>{GONE}</Note>
        ) : (
          <Waiting />
        )
      ) : data.length === 0 ? (
        <Note>No rules yet. Write them in rules.json, next to Emberline’s other settings.</Note>
      ) : (
        <ul>
          {data.map((r) => {
            const live = m.val(home, `rule.${r.id}.on`);
            const on = typeof live === 'boolean' ? live : r.on;
            return (
              <li key={r.id} className="flex items-center gap-1 border-t border-border py-3 first:border-t-0 first:pt-0">
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="text-[15px] leading-5 font-medium [overflow-wrap:anywhere]">{r.rule.name}</span>
                  <span className={cn('text-[13px] leading-[18px]', r.problem ? 'text-status-down' : 'text-muted-foreground')}>
                    {r.problem ? `Left out: ${r.problem}` : m.ruleWords(home, r)}
                    {!r.problem && on && r.next_ms && `. Next ${m.dayName(r.next_ms).toLowerCase()} at ${m.clock(r.next_ms)}`}
                  </span>
                </span>
                {!r.problem && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="press size-11 text-muted-foreground"
                      aria-label={`Run ${r.rule.name} now`}
                      title="Run now"
                      onClick={() => void act.runRule(r.id, r.rule.name)}
                    >
                      <Play aria-hidden />
                    </Button>
                    <Switch on={on} onChange={(to) => void act.switchRule(r.id, to)} label={r.rule.name} className="-mr-1.5" />
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </SheetFrame>
  );
}
