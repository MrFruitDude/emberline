import NumberFlow from '@number-flow/react';
import { ChevronRight, Radio, SkipForward } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/obsidian/button';
import { Skeleton } from '@/components/obsidian/skeleton';
import { Dot } from '@/components/Dot';
import { Notice } from '@/components/Notice';
import { Switch } from '@/components/Switch';
import { Thing } from '@/components/Thing';
import { useHome, type Home } from '@/lib/home';
import { cn } from '@/lib/utils';
import { Station } from '@/station/Station';
import * as act from './actions';
import { CHIP, GroupChips } from './GroupChips';
import { Art } from './music/Art';
import { PlayButton } from './music/PlayButton';
import { useRadio } from './music/useRadio';
import * as m from './model';
import { isMatched } from './sound';
import { useFetched } from '@/lib/useFetched';

const loadSheets = () => import('./sheets');
const OpenSheet = lazy(loadSheets);
const Weather = lazy(() => import('./Weather'));

export type Open =
  | { kind: 'light' | 'group' | 'speaker' | 'thermostat' | /** By its name. */ 'sensor' | 'join' | 'power' | /** An empty id is a new one. */ 'rule'; id: string }
  | { kind: 'music' | 'sign-in' | 'library-sign-in' | 'shopping' | 'log' | 'rules' | 'tune' | 'find' | 'backup' | 'weather' };

export function App() {
  const home = useHome();
  const [open, setOpen] = useState<Open | null>(null);
  const [seen, setSeen] = useState<readonly string[]>([]);
  const closed = useCallback(() => setOpen(null), []);

  const lamps = m.lamps(home);
  const lit = lamps.filter((l) => l.on);
  const speakers = m.speakers(home);
  const song = m.song(home);
  const join = m.joining(home)[0];

  // A new speaker introduces itself once, unless another card is open.
  const fresh = join && !seen.includes(join.id) ? join.id : null;
  useEffect(() => {
    if (!fresh || open) return;
    setSeen((all) => [...all, fresh]);
    setOpen({ kind: 'join', id: fresh });
  }, [fresh, open]);

  // The cards are fetched once the first screen is done, so the first touch does not wait for them.
  useEffect(() => {
    const t = setTimeout(() => void loadSheets(), 600);
    return () => clearTimeout(t);
  }, []);

  const known = home.loads > 0;
  return (
    <div className="mx-auto max-w-[1180px] font-sans lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:gap-16 lg:px-10">
      <header className="flex flex-col items-center overflow-x-clip px-6 pt-[max(3rem,calc(env(safe-area-inset-top)+1.5rem))] text-center lg:sticky lg:top-0 lg:h-dvh lg:justify-center lg:px-0 lg:py-10">
        <h1 aria-live="polite" className="max-w-[15ch] text-[clamp(2.125rem,9.2vw,3.25rem)] leading-[1.04] font-medium tracking-[-0.04em] text-balance lg:text-[52px]">
          {known ? m.sentence(lit, speakers.filter((s) => s.playing), song.playing) : 'Connecting to your home'}
        </h1>
        <Station ember={m.ember(home.link, speakers)} className="-mt-4 -mb-6 w-[min(112vw,30rem)] shrink-0 lg:-mt-6 lg:-mb-8 lg:w-[min(100%,34rem,62vh)]" />
        <Outside home={home} />
        <MainAction lit={lit} song={song} join={join} onOpen={setOpen} />
      </header>

      <main className="mx-auto flex w-full max-w-[560px] flex-col gap-9 px-4 pt-12 pb-[max(3rem,env(safe-area-inset-bottom))] lg:px-0 lg:pt-16">
        {known ? (
          <>
            <Music home={home} now={m.nowPlaying(home)} speakers={speakers} groups={m.groups(home, speakers)} song={song} onOpen={setOpen} />
            <Lights lamps={lamps} rooms={m.lightRooms(home)} scenes={m.scenes(home)} onOpen={setOpen} />
            <Heating home={home} onOpen={setOpen} />
            <Sensors home={home} onOpen={setOpen} />
            <Outdoors home={home} onOpen={setOpen} />
            <House home={home} onOpen={setOpen} />
          </>
        ) : (
          <Loading />
        )}
      </main>

      {open && (
        <Suspense>
          <OpenSheet open={open} onOpen={setOpen} onClosed={closed} />
        </Suspense>
      )}
      {!open && <Notice />}
    </div>
  );
}

function Outside({ home }: { home: Home }) {
  const o = m.outside(home);
  return (
    <p className="relative min-h-5 text-[14px] leading-5 text-balance text-muted-foreground">
      {o.temperature !== null && `${m.degrees(Math.round(o.temperature))} and ${o.sky} outside. ${o.sun && `${o.sun}.`}`}
    </p>
  );
}

/** One thing to do: the most useful one now. */
function MainAction({
  lit,
  song,
  join,
  onOpen,
}: {
  lit: m.Lamp[];
  song: ReturnType<typeof m.song>;
  join?: { id: string; name: string };
  onOpen: (o: Open) => void;
}) {
  const signIn = song.account === 'none' || song.account === 'failed' || song.account === 'waiting';
  const [label, run] = join
    ? [`Connect ${join.name}`, () => onOpen({ kind: 'join', id: join.id })]
    : signIn
      ? [song.account === 'waiting' ? 'Finish signing in to Spotify' : 'Sign in to Spotify', () => onOpen({ kind: 'sign-in' })]
      : lit.length
        ? [
            `Turn off ${lit.length === 1 ? 'the light' : lit.length === 2 ? 'both lights' : `all ${lit.length} lights`}`,
            () => lit.forEach((l) => act.switchLamp(l, false)),
          ]
        : [null, () => {}];
  return label ? (
    <Button id="main-action" className="press mt-6 h-13 min-w-[min(100%,20rem)] rounded-full px-7 text-[17px] tracking-[-0.015em]" onClick={run}>
      {label}
    </Button>
  ) : null;
}

// ---- sections: a small label, and one white card whose rows are split by hairlines

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  const id = `${title.toLowerCase()}-heading`;
  return (
    <section aria-labelledby={id}>
      <div className="mb-2 flex items-baseline justify-between gap-4 px-1 text-[13px] font-medium text-muted-foreground">
        <h2 id={id}>{title}</h2>
        <span className="text-right tabular-nums">{aside}</span>
      </div>
      {children}
    </section>
  );
}

const Chips = ({ label, children }: { label: string; children: ReactNode }) => (
  <div role="group" aria-label={label} className="scroll-quiet -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:flex-wrap lg:px-0.5">
    {children}
  </div>
);

const CARD = 'overflow-hidden rounded-2xl bg-card shadow-card';
const ROW =
  'flex min-w-0 flex-1 items-center gap-4 py-2 pl-4 text-left outline-none transition-colors duration-200 hover:bg-[var(--bg-quinary)] active:bg-[var(--bg-quinary)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground';

/** One thing: its picture, its name and state. Touching it opens its card. */
function Row({
  picture,
  name,
  state,
  tone,
  dim,
  aside,
  control,
  onOpen,
  id,
  plain,
}: {
  picture?: ReactNode;
  name: string;
  state: ReactNode;
  tone: 'up' | 'down' | 'none';
  dim?: boolean;
  aside?: ReactNode;
  control?: ReactNode;
  onOpen: () => void;
  id: string;
  /** Without the dot, for things that are not on or off. */
  plain?: boolean;
}) {
  return (
    <li id={id} className="flex items-center border-t border-border first:border-t-0">
      <button type="button" aria-haspopup="dialog" onClick={onOpen} className={cn(ROW, !picture && 'py-3 pl-[18px]', !control && 'pr-3')}>
        {picture && <span className={cn('size-[72px] shrink-0 transition-opacity duration-300', dim && 'opacity-45')}>{picture}</span>}
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-[15px] leading-5 font-medium [overflow-wrap:anywhere]">{name}</span>
          <span className="flex items-center gap-1.5 text-[13px] leading-[18px] text-muted-foreground tabular-nums">
            {!plain && <Dot tone={tone} />}
            {state}
          </span>
        </span>
        {aside}
        {!control && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground/60" />}
      </button>
      {control && <span className="shrink-0 pr-3">{control}</span>}
    </li>
  );
}

/** A thin bar with its value, as on the panel's account rows. */
function Meter({ value, on }: { value: number; on: boolean }) {
  return (
    <span className={cn('grid w-14 shrink-0 gap-1.5 text-right text-[12px] text-muted-foreground transition-opacity sm:w-[104px]', !on && 'opacity-0')}>
      <NumberFlow className="tabular-nums" value={Math.round(value)} suffix="%" />
      <span className="block h-1 overflow-hidden rounded-full bg-accent">
        <span className="block h-full origin-left rounded-full bg-foreground transition-transform duration-300" style={{ transform: `scaleX(${value / 100})` }} />
      </span>
    </span>
  );
}

function Music({ home, now, speakers, groups, song, onOpen }: { home: Home; now: m.Now; speakers: m.Speaker[]; groups: m.Group[]; song: ReturnType<typeof m.song>; onOpen: (o: Open) => void }) {
  const hasRadio = useRadio() !== null;
  const chosen = speakers.filter((s) => s.chosen).length;
  return (
    <Section title="Music" aside={speakers.length > 0 && `${chosen} of ${speakers.length} rooms`}>
      {/* With no group but "All speakers", the music card is the place for them. */}
      {groups.length > 1 && (
        <Chips label="Groups">
          <GroupChips groups={groups} speakers={speakers} />
        </Chips>
      )}
      <div className={CARD}>
        <div className="flex items-center">
          <button type="button" id="open-music" aria-haspopup="dialog" onClick={() => onOpen({ kind: 'music' })} className={cn(ROW, 'py-3.5')}>
            {now.title && <Art src={now.art} kind={now.source} className="size-16 rounded-[10px]" />}
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="line-clamp-2 text-[18px] leading-6 font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">{now.title ?? 'Nothing is playing'}</span>
              <span className="truncate text-[14px] leading-5 text-muted-foreground">
                {now.title ? `${now.about || (now.source === 'spotify' ? 'From Spotify' : '')}${now.playing ? '' : `${now.about ? ', p' : 'P'}aused`}` : 'Open the library'}
              </span>
            </span>
            {!now.title && <ChevronRight aria-hidden className="mr-3 size-4 shrink-0 text-muted-foreground/60" />}
          </button>
          {now.title && (
            <span className="flex shrink-0 items-center pr-3 pl-2">
              <PlayButton now={now} className="size-11 [&_svg]:size-5" />
              <Button variant="ghost" size="icon" className="press size-11" aria-label="Next" disabled={!now.canSkip} onClick={() => void act.control('next')}>
                <SkipForward className="size-5" fill="currentColor" aria-hidden />
              </Button>
            </span>
          )}
        </div>
        {hasRadio && (
          <button type="button" id="my-radio" onClick={() => void act.playRadio(m.radio(home).station ? '' : 'any')} aria-pressed={m.radio(home).station !== ''} className={cn(ROW, 'w-full border-t border-border py-3 pr-4')}>
            <span className={cn('grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-200', m.radio(home).station ? 'bg-foreground text-background' : 'bg-secondary')}>
              <Radio className="size-5" strokeWidth={1.8} aria-hidden />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="text-[15px] leading-5 font-medium">My Radio</span>
              <span className="text-[13px] leading-[18px] text-muted-foreground">{m.radio(home).station ? 'On. Touch to end it, the music goes on' : 'Songs you like, with clips between them'}</span>
            </span>
          </button>
        )}
        {now.problem && <p className="border-t border-border px-4 py-3 text-[13px] leading-[18px] text-status-down">{now.problem}</p>}
        <ul className="border-t border-border">
          {speakers.map((s) => (
            <Row
              key={s.id}
              id={`speaker-${s.id}`}
              picture={<Thing kind={s.kind} light={s.playing ? 1 : 0} className={cn('scale-[1.3]', s.kind === 'soundbar' && '-translate-y-[26%]')} />}
              name={s.name}
              state={m.speakerState(s, song.playing)}
              tone={s.playing ? 'up' : 'none'}
              dim={!s.chosen}
              aside={s.volume !== null && <Meter value={s.volume} on={s.chosen} />}
              control={<Switch on={s.chosen} onChange={(on) => void act.chooseSpeaker(s.id, on)} label={`Play in ${s.name}`} />}
              onOpen={() => onOpen({ kind: 'speaker', id: s.id })}
            />
          ))}
          {speakers.length > 1 && (
            <Row id="tune" plain tone="none" name="Match the speakers" state={isMatched(home) ? 'Matched' : 'Equally loud and in time, with your phone'} onOpen={() => onOpen({ kind: 'tune' })} />
          )}
          <Row id="find" plain tone="none" name="Add a speaker" state="Look for speakers and TVs at home" onOpen={() => onOpen({ kind: 'find' })} />
        </ul>
      </div>
    </Section>
  );
}

function Lights({
  lamps,
  rooms,
  scenes,
  onOpen,
}: {
  lamps: m.Lamp[];
  rooms: m.Lamp[];
  scenes: ReturnType<typeof m.scenes>;
  onOpen: (o: Open) => void;
}) {
  if (!lamps.length && !rooms.length) return null;
  const on = lamps.filter((l) => l.on).length;
  return (
    <Section title="Lights" aside={`${on} of ${lamps.length} on`}>
      {scenes.length > 0 && (
        <Chips label="Scenes">
          {scenes.map((s) => (
            <Button
              key={s.id}
              id={`scene-${s.id}`}
              variant="outline"
              aria-pressed={s.on}
              onClick={() => void act.playScene(s.id)}
              className={CHIP}
            >
              {s.label}
            </Button>
          ))}
        </Chips>
      )}
      <div className={CARD}>
        <ul className="grid grid-cols-3 gap-y-2 px-1.5 pt-3 pb-2 sm:grid-cols-4">
          {lamps.map((l) => (
            <li key={l.id} id={`lamp-${l.id}`} className="min-w-0 text-center">
              <button
                type="button"
                role="switch"
                aria-checked={l.on === true}
                aria-label={l.on === null ? `${l.name}, out of reach` : l.name}
                onClick={() => act.switchLamp(l, !l.on)}
                className={cn(
                  'press mx-auto block w-full max-w-[128px] rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-inset',
                  l.on === null && 'opacity-35'
                )}
              >
                <Thing kind="lamp" light={m.lampLight(l)} colour={l.colour} />
              </button>
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`${l.name}, ${m.lampState(l)}. More`}
                onClick={() => onOpen({ kind: 'light', id: l.id })}
                className="-mt-2 block min-h-11 w-full rounded-lg px-1 pt-1 pb-2 outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-inset"
              >
                <span className="block text-[14px] leading-[18px] font-medium [overflow-wrap:anywhere]">{l.name}</span>
                <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">{m.lampState(l)}</span>
              </button>
            </li>
          ))}
        </ul>
        {rooms.length > 0 && (
          <ul className={cn(lamps.length > 0 && 'border-t border-border')}>
            {rooms.map((r) => (
              <Row
                key={r.id}
                id={`room-${r.id}`}
                name={r.name}
                state={r.on ? 'On' : r.on === null ? 'Out of reach' : 'Off'}
                tone={r.on ? 'up' : 'none'}
                aside={r.level !== null && <Meter value={r.level} on={r.on === true} />}
                control={<Switch on={r.on === true} disabled={r.on === null} onChange={(to) => act.switchLamp(r, to)} label={`All lights in ${r.name}`} />}
                onOpen={() => onOpen({ kind: 'group', id: r.id })}
              />
            ))}
          </ul>
        )}
      </div>
    </Section>
  );
}

function Heating({ home, onOpen }: { home: Home; onOpen: (o: Open) => void }) {
  const all = m.thermostats(home);
  const power = m.power(home);
  if (!all.length && !power) return null;
  const challenge = m.challenge(home);
  const earned = m.savings(home);
  const meter = m.meterId(home);
  const warm = all.filter((t) => t.watts).length;
  return (
    <Section title="Heating" aside={[all.length > 0 && (warm ? `${warm} of ${all.length} heating` : 'None heating'), earned && `${earned} earned this season`].filter(Boolean).join(', ')}>
      <div className={CARD}>
        <ul>
          {all.map((t) => (
            <Row
              key={t.id}
              id={`heat-${t.id}`}
              picture={<Thing kind="thermostat" light={t.watts ? 1 : 0} className="scale-[1.2]" />}
              name={t.name}
              state={m.thermostatState(t)}
              tone={t.now === null ? 'down' : t.watts ? 'up' : 'none'}
              dim={t.now === null}
              aside={
                t.now !== null && (
                  <NumberFlow
                    className="shrink-0 text-[24px] leading-none font-medium tracking-[-0.03em]"
                    value={t.now}
                    suffix="°"
                    format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                  />
                )
              }
              onOpen={() => onOpen({ kind: 'thermostat', id: t.id })}
            />
          ))}
        </ul>
        {challenge && (
          <p className="flex items-center gap-2 border-t border-border px-[18px] py-3.5 text-[14px] leading-5">
            <Dot tone={challenge.running && challenge.joined ? 'up' : 'none'} />
            <span>
              <span className="font-medium">Hilo challenge.</span> {challenge.about}
              {!challenge.joined && '. You are not taking part'}
            </span>
          </p>
        )}
        {m.val(home, 'hilo.gateway.connected') === false && (
          <p className="flex items-center gap-2 border-t border-border px-[18px] py-3.5 text-[14px] leading-5">
            <Dot tone="down" />
            Hilo cannot reach its gateway. Check that it has power and internet.
          </p>
        )}
        {power && !meter && <p className="border-t border-border px-[18px] py-3.5 text-[14px] leading-5 text-muted-foreground">{power}</p>}
        {power && meter && (
          <ul className="border-t border-border">
            <Row
              id="power"
              name="Power"
              state={power}
              tone="none"
              onOpen={() => onOpen({ kind: 'power', id: meter })}
              plain
            />
          </ul>
        )}
      </div>
    </Section>
  );
}

function Sensors({ home, onOpen }: { home: Home; onOpen: (o: Open) => void }) {
  const all = m.sensors(home);
  if (!all.length) return null;
  return (
    <Section title="Sensors">
      <ul className={CARD}>
        {all.map((s) => (
          <Row key={s.name} id={`sensor-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} name={s.name} state={m.sensorState(s)} tone={!s.reachable ? 'down' : s.motion?.on ? 'up' : 'none'} dim={!s.reachable} onOpen={() => onOpen({ kind: 'sensor', id: s.name })} />
        ))}
      </ul>
    </Section>
  );
}

function Outdoors({ home, onOpen }: { home: Home; onOpen: (o: Open) => void }) {
  const [hours, setHours] = useState<m.Hour[]>([]);
  const { temperature, sky, sun } = m.outside(home);
  // The server's own reading changes when it has a new forecast, so no clock is needed here.
  useEffect(() => {
    if (temperature === null) return;
    let gone = false;
    fetch('/api/forecast')
      .then((r) => r.json())
      .then((all: m.Hour[]) => {
        const from = Date.now() - 3600e3;
        if (!gone) setHours(all.filter((h) => Date.parse(h.time) > from).slice(0, 24));
      })
      // The live connection reports a server that is gone.
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [temperature, sky, home.loads]);
  if (temperature === null) return null;
  return (
    <Section title="Outside" aside={sun}>
      <div className={cn(CARD, 'overflow-visible')}>
        {/* Swedish writes a true minus sign, and whole numbers look the same otherwise. */}
        <button type="button" id="weather" aria-haspopup="dialog" onClick={() => onOpen({ kind: 'weather' })} className={cn(ROW, 'w-full items-baseline gap-3 rounded-t-2xl px-[18px] pt-4 pb-3')}>
          <NumberFlow className="text-[40px] leading-none font-medium tracking-[-0.045em]" value={Math.round(temperature)} suffix="°" locales="sv" />
          <span className="flex-1 text-[15px] text-muted-foreground first-letter:uppercase">{sky}</span>
          <ChevronRight aria-hidden className="size-4 shrink-0 self-center text-muted-foreground/60" />
        </button>
        <div className="min-h-[16rem]">
          {hours.length > 0 && (
            <Suspense>
              <Weather hours={hours} />
            </Suspense>
          )}
        </div>
      </div>
      <p className="mt-3 px-1 text-[13px] text-muted-foreground">Weather from MET Norway</p>
    </Section>
  );
}

function House({ home, onOpen }: { home: Home; onOpen: (o: Open) => void }) {
  const version = m.val(home, 'list.shopping');
  const { data } = useFetched<{ items: { done: boolean }[] }>(version === null ? null : '/api/list', version);
  const open = data?.items.filter((i) => !i.done).length ?? 0;
  const rules = m.rulesOn(home);
  const failed = m.val(home, 'backup.good') === false;
  const last = m.val(home, 'backup.last');
  return (
    <Section title="Home">
      <ul className={CARD}>
        <Row id="shopping" plain tone="none" name="Shopping list" state={open ? `${open} to buy` : 'Nothing to buy'} onOpen={() => onOpen({ kind: 'shopping' })} />
        <Row id="log" plain tone="none" name="What happened" state="Everything that changed, newest first" onOpen={() => onOpen({ kind: 'log' })} />
        <Row id="rules" plain tone="none" name="Rules" state={rules.all ? `${rules.on} of ${rules.all} on` : 'None yet'} onOpen={() => onOpen({ kind: 'rules' })} />
        {last !== null && (
          <Row
            id="backup"
            plain={!failed}
            tone="down"
            name="Backups"
            state={failed ? 'The last one failed' : last ? `${m.dayName(String(last))} at ${m.clock(String(last))}` : 'None yet'}
            onOpen={() => onOpen({ kind: 'backup' })}
          />
        )}
      </ul>
    </Section>
  );
}

function Loading() {
  return (
    <div aria-hidden className="flex flex-col gap-9">
      {[3, 2].map((rows) => (
        <div key={rows} className="flex flex-col gap-3">
          <Skeleton className="h-4 w-20" />
          <div className={CARD}>
            {Array.from({ length: rows }, (_, i) => (
              <div key={i} className="flex items-center gap-4 border-t border-border p-4 first:border-t-0">
                <Skeleton className="size-14 rounded-xl" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
