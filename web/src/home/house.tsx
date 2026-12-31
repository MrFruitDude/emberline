/** The cards of the home itself: the shopping list, what happened, the rules and the backups. */
import { Check, Pencil, Play, Plus } from 'lucide-react';
import { useState, type ClipboardEvent, type ReactNode } from 'react';
import { Choice, FIELD, Fold, LABEL, Note, PILL, Unread } from '@/components/bits';
import { Dot } from '@/components/Dot';
import { Button } from '@/components/obsidian/button';
import { SheetFrame } from '@/components/Sheet';
import { Sortable } from '@/components/Sortable';
import { Switch } from '@/components/Switch';
import { say, type Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';
import * as act from './actions';
import type { Open } from './App';
import * as m from './model';
import { startWords, thenWords, type RuleItem } from './rules';

interface ListItem {
  id: number;
  name: string;
  done: boolean;
}

export function ShoppingSheet({ home }: { home: Home }) {
  const list = useFetched<{ items: ListItem[] }>('/api/list', m.val(home, 'list.shopping'));
  const [next, setNext] = useState('');
  // A tick shows at once. The list that follows confirms it.
  const [ticked, setTicked] = useState<Record<number, boolean>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const items = (list.data?.items ?? []).map((i) => ({ ...i, done: ticked[i.id] ?? i.done }));
  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const tick = async (i: ListItem) => {
    setTicked((t) => ({ ...t, [i.id]: !i.done }));
    await act.changeList({ id: i.id, done: !i.done });
    setTimeout(() => setTicked(({ [i.id]: _, ...rest }) => rest), 1500);
  };
  const paste = async (e: ClipboardEvent) => {
    const names = m.pastedList(e.clipboardData.getData('text'));
    if (names.length < 2) return;
    e.preventDefault();
    if (await act.changeList({ add_all: names })) {
      say(`${names.length} things added`);
      setNext('');
    }
  };
  const row = (i: ListItem, grip?: ReactNode) =>
    editing === i.id ? (
      <Edit item={i} done={() => setEditing(null)} />
    ) : (
      <div className="flex items-center">
        <button
          type="button"
          role="checkbox"
          aria-checked={i.done}
          onClick={() => void tick(i)}
          className="flex min-h-13 min-w-0 flex-1 items-center gap-3 rounded-lg py-2 text-left text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-foreground"
        >
          <span className={cn('grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-200', i.done ? 'bg-foreground text-background' : 'shadow-[inset_0_0_0_1.5px_var(--text-tertiary)]')}>
            {i.done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
          </span>
          <span className={cn('min-w-0 [overflow-wrap:anywhere]', i.done && 'text-muted-foreground line-through')}>{i.name}</span>
        </button>
        <Button variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label={`Change ${i.name}`} onClick={() => setEditing(i.id)}>
          <Pencil aria-hidden />
        </Button>
        {grip}
      </div>
    );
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
          placeholder="Add something, or paste a list"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={200}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          onPaste={(e) => void paste(e)}
          className={cn(FIELD, 'flex-1')}
        />
        <Button size="icon" className="press size-12" aria-label="Add" disabled={!next.trim()}>
          <Plus className="size-5" aria-hidden />
        </Button>
      </form>
      {!list.data ? (
        <Unread of={list} />
      ) : items.length === 0 ? (
        <Note>Nothing to buy. What you add here shows on every phone in the home.</Note>
      ) : (
        <>
          <Sortable
            items={open}
            nameOf={(i) => i.name}
            className="[&>li]:border-t [&>li]:border-border [&>li:first-child]:border-t-0"
            onMove={(i, to, order) => act.changeList({ id: i.id, before: order[to + 1]?.id ?? 0 })}
          >
            {(i, _, grip) => row(i, grip)}
          </Sortable>
          {done.length > 0 && (
            <>
              <div className={cn(LABEL, 'mt-6 flex items-center justify-between')}>
                <h3>In the basket</h3>
                <Button variant="ghost" className="-mr-3 h-11 text-muted-foreground" onClick={() => void act.changeList({ clear_done: true })}>
                  Clear
                </Button>
              </div>
              <ul>
                {done.map((i) => (
                  <li key={i.id} className="border-t border-border first:border-t-0">
                    {row(i)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </SheetFrame>
  );
}

function Edit({ item, done }: { item: ListItem; done: () => void }) {
  const [name, setName] = useState(item.name);
  return (
    <form
      className="flex flex-wrap items-center gap-2 py-2"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        e.preventDefault();
        done();
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim() === item.name || (await act.changeList({ id: item.id, name: name.trim() }))) done();
      }}
    >
      <input autoFocus aria-label={`New name for ${item.name}`} autoComplete="off" enterKeyHint="done" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} className={cn(FIELD, 'h-11 flex-1')} />
      <Button variant="outline" className="press h-11 rounded-full px-4 text-[14px]" disabled={!name.trim()}>
        Save
      </Button>
      <Button type="button" variant="ghost" className="h-11 px-3 text-[14px]" onClick={() => void act.changeList({ id: item.id, remove: true }).then(done)}>
        Remove
      </Button>
    </form>
  );
}

// ---- what happened

interface Told {
  at_ms: number;
  text: string;
  ids?: string[];
}
const PAGE = 60;
const ABOUT = [
  ['all', 'All'],
  ['hue', 'Lights'],
  ['hilo', 'Heating'],
  ['music', 'Music'],
  ['rule', 'Rules'],
] as const;
type About = (typeof ABOUT)[number][0];
const isAbout = (t: Told, what: About) => what === 'all' || (t.ids ?? []).some((id) => id.startsWith(`${what}.`) || (what === 'music' && id.startsWith('room.')));

export function LogSheet() {
  const [about, setAbout] = useState<About>('all');
  const [day, setDay] = useState('');
  const [before, setBefore] = useState<number | null>(null);
  const [older, setOlder] = useState<Told[]>([]);
  const log = useFetched<Told[]>(`/api/log?limit=${PAGE}${before ? `&before=${before}` : ''}`);
  const all = [...older, ...(log.data ?? [])].filter((t, i, list) => list.findIndex((o) => o.at_ms === t.at_ms && o.text === t.text) === i);
  const shown = all.filter((t) => isAbout(t, about));
  const days = new Map<string, Told[]>();
  for (const t of shown) {
    const name = m.dayName(t.at_ms);
    days.set(name, [...(days.get(name) ?? []), t]);
  }
  const goTo = (to: string) => {
    setDay(to);
    setOlder([]);
    // Up to the end of that day.
    setBefore(to ? new Date(`${to}T00:00`).getTime() + 24 * 3600e3 : null);
  };
  return (
    <SheetFrame title="What happened">
      <div className="grid gap-2 pt-4">
        <Choice label="Show" options={ABOUT} value={about} onChange={setAbout} className="[&_label]:text-[13px]" />
        <label className="flex min-h-11 items-center justify-between gap-3 text-[14px] text-muted-foreground">
          Up to this day
          <input type="date" max={new Date().toLocaleDateString('en-CA')} value={day} onChange={(e) => goTo(e.target.value)} className={cn(FIELD, 'h-11 text-foreground')} />
        </label>
      </div>
      {all.length === 0 && (log.data ? <Note>Nothing yet. Lights, heating and rules show here once they change.</Note> : <Unread of={log} />)}
      {all.length > 0 && shown.length === 0 && <Note>None of the last {all.length} things was about this.</Note>}
      {[...days].map(([name, told]) => (
        <section key={name} className="mt-5">
          <h3 className={LABEL}>{name}</h3>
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
      {log.data?.length === PAGE && (
        <Button
          variant="outline"
          className="press mt-5 h-11 w-full rounded-full text-[15px]"
          disabled={log.busy}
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

// ---- rules

export const useRules = (home: Home) => useFetched<RuleItem[]>('/api/rules', m.val(home, 'list.rules'));

const nextWords = (at: number) => `${m.dayName(at)} at ${m.clock(at)}`;

export function RulesSheet({ home, onOpen }: { home: Home; onOpen: (o: Open) => void }) {
  const rules = useRules(home);
  const automations = m.automations(home);
  const { data } = rules;
  return (
    <SheetFrame
      title="Rules"
      about={data?.length ? 'What your home does by itself.' : undefined}
      footer={
        data && (
          <Button className={PILL} onClick={() => onOpen({ kind: 'rule', id: '' })}>
            New rule
          </Button>
        )
      }
    >
      {!data ? (
        <Unread of={rules} />
      ) : data.length === 0 ? (
        <Note>No rules yet. A rule can turn on the lights at sunset, lower the heating at night, or light the hall when someone walks in.</Note>
      ) : (
        <ul>
          {data.map((r) => {
            const live = m.val(home, `rule.${r.id}.on`);
            const on = typeof live === 'boolean' ? live : r.on;
            const ran = m.val(home, `rule.${r.id}.ran`);
            return (
              <li key={r.id} id={`rule-${r.id}`} className="flex items-center gap-1 border-t border-border first:border-t-0">
                <button
                  type="button"
                  onClick={() => onOpen({ kind: 'rule', id: r.id })}
                  aria-label={`Change ${r.rule.name || 'a rule without a name'}`}
                  className="grid min-w-0 flex-1 gap-0.5 rounded-lg py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-foreground"
                >
                  <span className="text-[15px] leading-5 font-medium [overflow-wrap:anywhere]">{r.rule.name || 'Without a name'}</span>
                  {r.problem ? (
                    <span className="text-[13px] leading-[18px] text-status-down">Left out: {r.problem}</span>
                  ) : (
                    <>
                      <span className="text-[13px] leading-[18px] text-muted-foreground">
                        {startWords(home, r.rule)}. {thenWords(home, r.rule)}.
                      </span>
                      {(on && r.next_ms) || ran ? (
                        <span className="text-[13px] leading-[18px] text-muted-foreground">
                          {on && r.next_ms ? `Next: ${nextWords(r.next_ms)}` : `Ran: ${nextWords(Date.parse(String(ran)))}`}
                        </span>
                      ) : null}
                    </>
                  )}
                </button>
                {!r.problem && (
                  <>
                    <Button variant="ghost" size="icon" className="press size-11 text-muted-foreground" aria-label={`Run ${r.rule.name} now`} title="Run now" onClick={() => void act.runRule(r.id, r.rule.name)}>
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
      {automations.length > 0 && (
        <section className="mt-6">
          <h3 className={LABEL}>From the light bridge</h3>
          <p className="mt-1 text-[13px] leading-[18px] text-muted-foreground">These are made in the Hue app and run on the bridge.</p>
          <ul className="mt-2">
            {automations.map((a) => (
              <li key={a.id} id={`automation-${a.id}`} className="flex min-h-13 items-center gap-3 border-t border-border first:border-t-0">
                <span className={cn('min-w-0 flex-1 text-[15px] [overflow-wrap:anywhere]', a.on === null && 'text-muted-foreground')}>{a.name}</span>
                <Switch on={a.on === true} disabled={a.on === null} onChange={(to) => void act.switchAutomation(a.id, to)} label={a.name} className="-mr-1.5" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </SheetFrame>
  );
}

// ---- backups

interface Backups {
  folder: string;
  opens: boolean;
  files: number;
  kept: { time: string; bytes: number }[];
}
const size = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1000))} kB` : `${(bytes / 1e6).toFixed(1)} MB`);

export function BackupSheet({ home }: { home: Home }) {
  const last = m.val(home, 'backup.last');
  const running = m.val(home, 'backup.running') === true;
  const problem = m.val(home, 'backup.good') === false ? String(m.val(home, 'backup.problem') || 'The last backup failed') : '';
  const all = useFetched<Backups>('/api/backups', last);
  const { data } = all;
  const good = Boolean(data?.opens) && !problem;
  return (
    <SheetFrame
      title="Backups"
      about="Settings and history are copied once a day, and each copy is read back to check it."
      footer={
        <Button className={PILL} disabled={running} onClick={() => void act.backUp()}>
          {running ? 'Making a backup' : 'Back up now'}
        </Button>
      }
    >
      {!data ? (
        <Unread of={all} />
      ) : (
        <>
          <div role="status" className="grid gap-1 rounded-2xl bg-[var(--bg-quinary)] p-5 text-center">
            <p className="text-[22px] leading-7 font-semibold tracking-[-0.025em] text-balance">{data.kept.length ? nextWords(Date.parse(data.kept[0].time)) : 'No backup yet'}</p>
            {data.kept.length > 0 && (
              <p className="flex items-center justify-center gap-2 text-[14px] leading-5 text-muted-foreground">
                <Dot tone={data.opens ? 'up' : 'down'} />
                {data.opens ? `Good. All ${data.files} files in it can be read` : 'This one cannot be read'}
              </p>
            )}
            {problem && !good && <p className="text-[14px] leading-5 text-status-down">{problem}. The next try is within the hour.</p>}
          </div>
          <div className="mt-5">
            <Fold title="All backups" aside={`${data.kept.length} kept`}>
              <ul className="text-[14px] tabular-nums">
                {data.kept.map((k) => (
                  <li key={k.time} className="flex justify-between gap-3 border-t border-border py-2.5 first:border-t-0">
                    <span>{nextWords(Date.parse(k.time))}</span>
                    <span className="text-muted-foreground">{size(k.bytes)}</span>
                  </li>
                ))}
              </ul>
            </Fold>
            <Fold title="Bring one back">
              <p className="text-[14px] leading-5 text-muted-foreground">
                Stop Emberline on its computer, then run <code className="font-mono text-[13px] text-foreground [overflow-wrap:anywhere]">emberline restore {data.folder}/FILE</code>. What it replaces is kept beside it.
              </p>
            </Fold>
          </div>
        </>
      )}
    </SheetFrame>
  );
}
