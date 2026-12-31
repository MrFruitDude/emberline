/** Makes or changes one rule, read from top to bottom like a sentence: when, only if, then. */
import { Minus, Plus, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Choice, FIELD, LABEL, PILL, Sure } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import { SegmentSlider } from '@/components/SegmentSlider';
import { SheetFrame } from '@/components/Sheet';
import type { Home } from '@/lib/home';
import { cn } from '@/lib/utils';
import * as act from './actions';
import * as m from './model';
import * as r from './rules';

const SELECT = cn(FIELD, 'picker w-full appearance-none pr-10');

/** A list to choose from, in groups. The phone shows its own, which everybody knows how to use. */
function Pick({ label, all, value, onChange, empty }: { label: string; all: { key: string; name: string; group: string }[]; value: string; onChange: (key: string) => void; empty?: string }) {
  const groups = [...new Set(all.map((x) => x.group))];
  return (
    <select aria-label={label} className={SELECT} value={all.some((x) => x.key === value) ? value : ''} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>
        {empty ?? 'Choose'}
      </option>
      {groups.map((g) => (
        <optgroup key={g} label={g}>
          {all
            .filter((x) => x.group === g)
            .map((x) => (
              <option key={x.key} value={x.key}>
                {x.name}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

export function Stepper({ label, value, step, min, max, say, onChange }: { label: string; value: number; step: number; min: number; max: number; say: (n: number) => string; onChange: (n: number) => void }) {
  const to = (n: number) => onChange(Math.min(max, Math.max(min, Math.round(n / step) * step)));
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-2">
      <Button type="button" variant="secondary" size="icon" className="press size-11" aria-label={`${label}: less`} disabled={value <= min} onClick={() => to(value - step)}>
        <Minus aria-hidden />
      </Button>
      <output aria-live="polite" className="min-w-0 text-center text-[16px] font-medium tabular-nums">
        {say(value)}
      </output>
      <Button type="button" variant="secondary" size="icon" className="press size-11" aria-label={`${label}: more`} disabled={value >= max} onClick={() => to(value + step)}>
        <Plus aria-hidden />
      </Button>
    </div>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid grid-cols-1 gap-3 border-t border-border py-5">
    <h3 className="text-[17px] font-semibold tracking-[-0.02em]">{title}</h3>
    {children}
  </section>
);

/** Something in the home, and what has to become or be so. */
function WhenPart({ label, all, value, becomes, onChange, onRemove }: { label: string; all: r.Watched[]; value: r.When | null; becomes: boolean; onChange: (w: r.When) => void; onRemove?: () => void }) {
  const what = all.find((x) => x.id === value?.id);
  const side = typeof value?.above === 'number' ? 'above' : 'below';
  const amount = value?.[side] ?? (what?.kind === 'number' ? what.start : 0);
  return (
    <div className="grid grid-cols-1 gap-2">
      <div className="flex gap-1">
        <div className="min-w-0 flex-1">
          <Pick
            label={label}
            all={all.map((x) => ({ key: x.id, name: x.name, group: x.group }))}
            value={value?.id ?? ''}
            onChange={(id) => onChange(r.firstWhen(all.find((x) => x.id === id) as r.Watched))}
          />
        </div>
        {onRemove && (
          <Button type="button" variant="ghost" size="icon" className="-mr-2 size-12 text-muted-foreground" aria-label="Remove this condition" onClick={onRemove}>
            <X aria-hidden />
          </Button>
        )}
      </div>
      {what?.kind === 'yes' && value && (
        <Choice
          label={what.name}
          options={(becomes ? what.becomes : what.is).map((t, i) => [i ? 'off' : 'on', t[0].toUpperCase() + t.slice(1)] as const)}
          value={value.on ? 'on' : 'off'}
          onChange={(v) => onChange({ id: what.id, on: v === 'on' })}
        />
      )}
      {what?.kind === 'number' && value && (
        <>
          <Choice
            label={what.name}
            options={[
              ['below', becomes ? 'Goes below' : 'Is below'],
              ['above', becomes ? 'Goes above' : 'Is above'],
            ]}
            value={side}
            onChange={(v) => onChange({ id: what.id, [v]: amount })}
          />
          <Stepper
            label={what.name}
            value={amount}
            step={what.step}
            min={-50}
            max={30000}
            say={(n) => (what.unit === '°' ? m.degrees(n) : `${n}${what.unit}`)}
            onChange={(n) => onChange({ id: what.id, [side]: n })}
          />
        </>
      )}
      {what?.kind === 'words' && value && (
        <select aria-label={what.name} className={SELECT} value={value.text ?? ''} onChange={(e) => onChange({ id: what.id, text: e.target.value })}>
          {what.options.map(([t, words]) => (
            <option key={t} value={t}>
              {words[0].toUpperCase() + words.slice(1)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function ThenPart({ all, value, onChange, onRemove }: { all: r.Target[]; value: r.Act; onChange: (a: r.Act) => void; onRemove: () => void }) {
  const t = r.targetOf(all, value);
  return (
    <li className="grid grid-cols-1 gap-2">
      <div className="flex gap-1">
        <div className="min-w-0 flex-1">
          <Pick label="What to change" all={all} value={t?.key ?? ''} onChange={(k) => onChange(r.firstAct(all.find((x) => x.key === k) as r.Target))} empty={t ? undefined : 'Not here now'} />
        </div>
        <Button type="button" variant="ghost" size="icon" className="-mr-2 size-12 text-muted-foreground" aria-label={`Remove ${t?.name ?? 'this'}`} onClick={onRemove}>
          <X aria-hidden />
        </Button>
      </div>
      {t?.kind === 'thermostat' && <Stepper label={t.name} value={value.celsius ?? 20} step={0.5} min={5} max={30} say={m.degrees} onChange={(celsius) => onChange({ ...value, celsius })} />}
      {(t?.kind === 'light' || t?.kind === 'group') && (
        <>
          <Choice
            label={t.name}
            options={[
              ['on', 'On'],
              ...(t.dims ? ([['dim', 'Set brightness']] as const) : []),
              ['off', 'Off'],
            ]}
            value={value.on === false ? 'off' : typeof value.percent === 'number' ? 'dim' : 'on'}
            onChange={(v) => onChange({ [t.kind]: t.id, on: v !== 'off', ...(v === 'dim' ? { percent: 40 } : {}) })}
          />
          {typeof value.percent === 'number' && value.on !== false && (
            <SegmentSlider label={`Brightness of ${t.name}`} className="h-11" min={1} value={value.percent} onChange={(percent) => onChange({ ...value, percent })} />
          )}
        </>
      )}
    </li>
  );
}

const EMPTY: r.Rule = { name: '', at: 'sunset', then: [] };
type Kind = 'clock' | 'sun' | 'change';
const kindOf = (x: r.Rule): Kind => (x.when ? 'change' : /^\d/.test(x.at ?? '') ? 'clock' : 'sun');

export function RuleSheet({ home, item, back }: { home: Home; /** Nothing for a new one. */ item?: r.RuleItem; back: () => void }) {
  const [x, setX] = useState<r.Rule>(item?.rule ?? EMPTY);
  const [kind, setKind] = useState<Kind>(kindOf(x));
  const [busy, setBusy] = useState(false);
  const set = (change: Partial<r.Rule>) => setX((old) => ({ ...old, ...change }));
  const seen = r.watched(home);
  const can = r.targets(home);
  const days = x.days?.length ? x.days : r.DAYS.map(([d]) => d);
  const lacks = r.missing(x);
  const words = lacks ? '' : `${r.startWords(home, x, seen)}: ${r.thenWords(home, x, can)}.`;
  const offset = x.offset_min ?? 0;

  const turn = (to: Kind) => {
    setKind(to);
    set(to === 'change' ? { at: null, offset_min: null } : { when: null, offset_min: null, at: to === 'clock' ? '07:00' : 'sunset' });
  };
  const save = async () => {
    setBusy(true);
    const ready = r.toSend({ ...x, name: x.name.trim() || r.nameFor(home, x) });
    if (await act.saveRule(item?.id, ready)) back();
    else setBusy(false);
  };

  return (
    <SheetFrame
      title={item ? 'Change rule' : 'New rule'}
      footer={
        <div className="grid w-full gap-2">
          <p aria-live="polite" className="text-center text-[13px] leading-[18px] text-balance text-muted-foreground">
            {lacks || words}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" className={cn(PILL, 'flex-1')} onClick={back}>
              Cancel
            </Button>
            <Button className={cn(PILL, 'flex-[1.6]')} disabled={Boolean(lacks) || busy} onClick={() => void save()}>
              Save
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-2 pt-4 pb-5">
        <label htmlFor="rule-name" className={LABEL}>
          Name
        </label>
        <input id="rule-name" autoComplete="off" maxLength={60} placeholder={lacks ? 'Evening lights' : r.nameFor(home, x)} value={x.name} onChange={(e) => set({ name: e.target.value })} className={FIELD} />
        {item?.problem && <p className="text-[13px] leading-[18px] text-status-down">It was left out: {item.problem}.</p>}
      </div>

      <Part title="When">
        <Choice
          label="What starts it"
          options={[
            ['clock', 'A time'],
            ['sun', 'The sun'],
            ['change', 'A change'],
          ]}
          value={kind}
          onChange={turn}
        />
        {kind === 'clock' && <input type="time" required aria-label="Time" value={x.at ?? ''} onChange={(e) => e.target.value && set({ at: e.target.value })} className={cn(FIELD, 'w-full text-center text-[22px] font-medium tabular-nums')} />}
        {kind === 'sun' && (
          <>
            <select aria-label="Moment" className={SELECT} value={x.at ?? 'sunset'} onChange={(e) => set({ at: e.target.value })}>
              {r.SUN.map(([v, text]) => (
                <option key={v} value={v}>
                  {text}
                </option>
              ))}
            </select>
            <Stepper
              label="How long before or after"
              value={offset}
              step={5}
              min={-180}
              max={180}
              say={(n) => (n ? `${Math.abs(n)} min ${n < 0 ? 'before' : 'after'}` : 'Exactly then')}
              onChange={(offset_min) => set({ offset_min })}
            />
          </>
        )}
        {kind === 'change' && <WhenPart label="What changes" all={seen} value={x.when ?? null} becomes onChange={(when) => set({ when })} />}
      </Part>

      <Part title="Only">
        <div role="group" aria-label="Days" className="grid grid-cols-7 gap-1">
          {r.DAYS.map(([d, name]) => (
            <button
              key={d}
              type="button"
              aria-pressed={days.includes(d)}
              aria-label={name}
              onClick={() => {
                const next = days.includes(d) ? days.filter((o) => o !== d) : [...days, d];
                if (next.length) set({ days: r.DAYS.map(([o]) => o).filter((o) => next.includes(o)) });
              }}
              className="press h-11 min-w-0 rounded-xl bg-secondary text-[14px] font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {name.slice(0, 2)}
            </button>
          ))}
        </div>
        {x.from !== undefined && x.from !== null ? (
          <div className="flex items-center gap-2">
            <input type="time" aria-label="From" value={x.from} onChange={(e) => set({ from: e.target.value })} className={cn(FIELD, 'flex-1 px-2 text-center tabular-nums')} />
            <span className="text-[14px] text-muted-foreground">to</span>
            <input type="time" aria-label="Until" value={x.until ?? ''} onChange={(e) => set({ until: e.target.value })} className={cn(FIELD, 'flex-1 px-2 text-center tabular-nums')} />
            <Button type="button" variant="ghost" size="icon" className="-mr-2 size-12 text-muted-foreground" aria-label="At any time of the day" onClick={() => set({ from: null, until: null })}>
              <X aria-hidden />
            </Button>
          </div>
        ) : null}
        {(x.only_if ?? []).map((w, i, all) => (
          <WhenPart
            key={i}
            label="Condition"
            all={seen}
            value={w.id ? w : null}
            becomes={false}
            onChange={(to) => set({ only_if: all.map((o, at) => (at === i ? to : o)) })}
            onRemove={() => set({ only_if: all.filter((_, at) => at !== i) })}
          />
        ))}
        <div className="-ml-3 flex flex-wrap">
          {!x.from && (
            <Button type="button" variant="ghost" className="h-11 px-3 text-[14px]" onClick={() => set({ from: '22:00', until: '06:00' })}>
              <Plus aria-hidden />
              Between two times
            </Button>
          )}
          {(x.only_if?.length ?? 0) < 10 && seen.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              className="h-11 px-3 text-[14px]"
              onClick={() => {
                // Darkness is what people ask for most.
                const next = seen.find((s) => s.id === 'sun.up' && !x.only_if?.some((o) => o.id === s.id)) ?? seen[0];
                set({ only_if: [...(x.only_if ?? []), next.id === 'sun.up' ? { id: next.id, on: false } : r.firstWhen(next)] });
              }}
            >
              <Plus aria-hidden />
              While something is so
            </Button>
          )}
        </div>
      </Part>

      <Part title="Then">
        {x.then.length > 0 && (
          <ul className="grid grid-cols-1 gap-5">
            {x.then.map((a, i) => (
              <ThenPart key={i} all={can} value={a} onChange={(to) => set({ then: x.then.map((o, at) => (at === i ? to : o)) })} onRemove={() => set({ then: x.then.filter((_, at) => at !== i) })} />
            ))}
          </ul>
        )}
        {x.then.length < 20 && <Pick label="Add something to do" all={can} value="" empty={x.then.length ? 'And also' : 'Choose a light, scene or heater'} onChange={(k) => set({ then: [...x.then, r.firstAct(can.find((t) => t.key === k) as r.Target)] })} />}
      </Part>

      {item && (
        <div className="flex justify-center border-t border-border pt-3">
          <Sure text="Delete this rule" sure={`Yes, delete ${item.rule.name || 'it'}`} onSure={async () => (await act.removeRule(item.id)) && back()} />
        </div>
      )}
    </SheetFrame>
  );
}
