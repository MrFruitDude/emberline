/** What is inside each card. This file loads after the first screen. */
import { Minus, Plus } from 'lucide-react';
import NumberFlow from '@number-flow/react';
import { useRef, useState } from 'react';
import { Button } from '@/components/obsidian/button';
import { SegmentSlider } from '@/components/SegmentSlider';
import { Sheet, SheetFrame, useSheet } from '@/components/Sheet';
import { Switch } from '@/components/Switch';
import { Thing, type ThingKind } from '@/components/Thing';
import { useHome, type Home } from '@/lib/home';
import { cn } from '@/lib/utils';
import * as act from './actions';
import * as m from './model';
import { LogSheet, RulesSheet, ShoppingSheet } from './house';
import { MusicSheet } from './music/MusicSheet';
import { Past } from './Past';
import { TuneSheet } from './TuneSheet';
import { GroupChips } from './GroupChips';
import type { Open } from './App';

const STAGE = 'my-1 w-[min(17.5rem,72vw,36vh)]';
const PILL = 'press h-13 w-full rounded-full text-[17px] tracking-[-0.015em]';

export default function OpenSheet({ open, onOpen, onClosed }: { open: Open; onOpen: (o: Open) => void; onClosed: () => void }) {
  const home = useHome();
  return (
    <Sheet onClosed={onClosed} tall={open.kind === 'music'}>
      <Content open={open} home={home} onOpen={onOpen} />
    </Sheet>
  );
}

function Content({ open, home, onOpen }: { open: Open; home: Home; onOpen: (o: Open) => void }) {
  // A card stays readable while it leaves, also when its thing has just disappeared.
  const joined = useRef(open.kind === 'join' ? m.joining(home).find((j) => j.id === open.id) : undefined);
  switch (open.kind) {
    case 'light': {
      const lamp = m.lamps(home).find((l) => l.id === open.id);
      return lamp ? <LampSheet lamp={lamp} /> : <Gone />;
    }
    case 'group': {
      const lamp = m.lightRooms(home).find((l) => l.id === open.id);
      return lamp ? <LampSheet lamp={lamp} /> : <Gone />;
    }
    case 'speaker': {
      const s = m.speakers(home).find((x) => x.id === open.id);
      return s ? <SpeakerSheet speaker={s} song={m.song(home)} /> : <Gone />;
    }
    case 'thermostat': {
      const t = m.thermostats(home).find((x) => x.id === open.id);
      return t ? <ThermostatSheet of={t} /> : <Gone />;
    }
    case 'music':
      return <MusicSheet home={home} rooms={<Rooms home={home} />} onSignIn={() => onOpen({ kind: 'library-sign-in' })} />;
    case 'tune':
      return <TuneSheet home={home} />;
    case 'shopping':
      return <ShoppingSheet home={home} />;
    case 'log':
      return <LogSheet />;
    case 'rules':
      return <RulesSheet home={home} />;
    case 'power':
      return <PowerSheet home={home} id={open.id} />;
    case 'sign-in':
      return <SignInSheet key="speaker" what="spotify" song={m.song(home)} />;
    case 'library-sign-in':
      return <SignInSheet key="library" what="spotify-library" song={{ account: m.libraryAccount(home), signIn: String(m.val(home, 'music.library_sign_in') ?? '') }} />;
    case 'join':
      return joined.current ? <JoinSheet {...joined.current} /> : <Gone />;
  }
}

const Gone = () => <SheetFrame title="Not here any more" about="This was just removed from your home." />;

function LampSheet({ lamp }: { lamp: m.Lamp }) {
  const lost = lamp.on === null;
  const room = lamp.kind === 'group';
  return (
    <SheetFrame
      title={lamp.name}
      stage={<Thing kind="lamp" eager className={cn(STAGE, lost && 'opacity-35')} light={m.lampLight(lamp)} colour={lamp.colour} />}
      tone={lost ? 'down' : lamp.on ? 'up' : 'none'}
      about={
        lost
          ? 'Out of reach. Check that it has power.'
          : room
            ? 'Changes here reach every lamp in the room.'
            : lamp.on
              ? 'On'
              : 'Off'
      }
      footer={
        !lost && (
          <>
            <span className="text-[15px] font-medium">{room ? 'All lights' : 'Light'}</span>
            <Switch on={lamp.on === true} onChange={(on) => act.switchLamp(lamp, on)} label={room ? `All lights in ${lamp.name}` : lamp.name} />
          </>
        )
      }
    >
      {!lost && (
        <div className="grid gap-6">
          {lamp.level !== null && (
            <Measure label="Brightness" value={lamp.on ? lamp.level : 0}>
              <SegmentSlider
                label="Brightness"
                min={1}
                value={lamp.on ? Math.max(1, lamp.level) : null}
                fill={lamp.on ? lamp.colour : undefined}
                onChange={(v) => void act.dimLamp(lamp, v)}
              />
            </Measure>
          )}
          {lamp.hasColour && (
            <div className="flex justify-between" role="group" aria-label="Colour">
              {act.COLOURS.map(([name, tint, colour]) => (
                <button
                  key={name}
                  type="button"
                  aria-label={name}
                  title={name}
                  onClick={() => void act.tintLamp(lamp, tint)}
                  className="press size-11 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  style={{ background: colour }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </SheetFrame>
  );
}

function Measure({ label, value, children }: { label: string; value: number; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between text-[13px] font-medium text-muted-foreground">
        <span>{label}</span>
        <NumberFlow className="text-foreground tabular-nums" value={Math.round(value)} suffix="%" />
      </div>
      {children}
    </div>
  );
}

function SpeakerSheet({ speaker: s, song }: { speaker: m.Speaker; song: ReturnType<typeof m.song> }) {
  return (
    <SheetFrame
      title={s.name}
      stage={<Thing kind={s.kind} eager className={cn(STAGE, s.kind === 'soundbar' && '-mt-14')} light={s.playing ? 1 : 0} />}
      tone={s.playing ? 'up' : 'none'}
      about={
        !s.chosen
          ? 'Stays quiet while the other rooms play.'
          : s.playing && song.title
            ? `Playing ${song.title}`
            : song.playing
              ? 'Waiting for the speaker to connect.'
              : 'Plays along when music starts.'
      }
      footer={
        <>
          <span className="text-[15px] font-medium">Play here</span>
          <Switch on={s.chosen} onChange={(on) => void act.chooseSpeaker(s.id, on)} label={`Play in ${s.name}`} />
        </>
      }
    >
      {s.volume === null ? (
        s.chosen && <p className="pb-2 text-center text-[13px] text-muted-foreground">Volume shows once it plays</p>
      ) : (
        <Measure label="Volume" value={s.volume}>
          <SegmentSlider label="Volume" value={s.volume} onChange={(v) => void act.setVolume(s.id, v)} />
        </Measure>
      )}
    </SheetFrame>
  );
}

function ThermostatSheet({ of: t }: { of: m.Thermostat }) {
  const [want, setWant] = useState<number | null>(null);
  const goal = want ?? t.goal;
  const nudge = (by: number) => goal !== null && setWant(Math.min(30, Math.max(5, goal + by)));
  const step = 'press size-14 rounded-full hover:bg-accent';
  return (
    <SheetFrame
      title={t.name}
      stage={
        <Thing kind="thermostat" eager className={cn(STAGE, '@container')} light={t.watts ? 1 : 0}>
          <span className="absolute inset-x-0 top-[38.6%] -translate-y-1/2 text-center text-[11cqw] leading-none font-semibold tracking-[-0.04em] text-[#f7f4f0]">
            {t.now === null ? '\u2013' : m.degrees(t.now)}
          </span>
        </Thing>
      }
      tone={t.now === null ? 'down' : t.watts ? 'up' : 'none'}
      about={
        t.now === null || t.goal === null
          ? 'Out of reach. Check that it has power.'
          : t.watts
            ? `Heating with ${Math.round(t.watts)} W`
            : `Not heating. Set to ${m.degrees(t.goal)}`
      }
    >
      {goal !== null && (
        <div className="grid gap-5">
          <div className="grid grid-cols-[56px_1fr_56px] items-center">
            <Button variant="secondary" size="icon" className={step} aria-label="Lower" disabled={goal <= 5} onClick={() => nudge(-0.5)}>
              <Minus className="size-5" aria-hidden />
            </Button>
            <NumberFlow
              className="text-center text-[52px] leading-none font-medium tracking-[-0.05em]"
              value={goal}
              suffix="°"
              format={{ maximumFractionDigits: 1 }}
              aria-label="Temperature to set"
            />
            <Button variant="secondary" size="icon" className={step} aria-label="Raise" disabled={goal >= 30} onClick={() => nudge(0.5)}>
              <Plus className="size-5" aria-hidden />
            </Button>
          </div>
          <Button
            className={PILL}
            disabled={goal === t.goal}
            onClick={() => {
              setWant(null);
              void act.setHeat(t, goal);
            }}
          >
            Set to {m.degrees(goal)}
          </Button>
        </div>
      )}
      <div className="mt-7 border-t border-border pt-5">
        <Past id={`hilo.${t.id}.temperature`} label="Last 24 hours" say={(n) => m.degrees(n)} />
      </div>
    </SheetFrame>
  );
}

function PowerSheet({ home, id }: { home: Home; id: string }) {
  const watts = m.val(home, `hilo.${id}.power`);
  const kw = (n: number) => `${(n / 1000).toFixed(1)} kW`;
  return (
    <SheetFrame title="Power" about="What the meter reads for the whole home.">
      <p className="mb-7 text-center text-[52px] leading-none font-medium tracking-[-0.05em]">
        {typeof watts === 'number' ? <NumberFlow value={watts / 1000} suffix=" kW" format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} /> : '\u2013'}
      </p>
      <Past id={`hilo.${id}.power`} label="Last 24 hours" say={kw} floor={0} />
    </SheetFrame>
  );
}

function Rooms({ home }: { home: Home }) {
  const rooms = m.speakers(home);
  const { playing } = m.song(home);
  return (
    <>
      <Groups home={home} speakers={rooms} />
      <ul>
        {rooms.map((s) => (
          <li key={s.id} className="border-t border-border py-3 first:border-t-0 first:pt-0">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 text-[15px] font-medium [overflow-wrap:anywhere]">{s.name}</span>
              <span className="ml-auto text-[13px] text-muted-foreground tabular-nums">
                {s.chosen && s.volume !== null ? <NumberFlow value={Math.round(s.volume)} suffix="%" /> : m.speakerState(s, playing)}
              </span>
              <Switch on={s.chosen} onChange={(on) => void act.chooseSpeaker(s.id, on)} label={`Play in ${s.name}`} className="-mr-1.5" />
            </div>
            {s.chosen && s.volume !== null && (
              <SegmentSlider className="mt-1 h-11" label={`Volume in ${s.name}`} value={s.volume} onChange={(v) => void act.setVolume(s.id, v)} />
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Choosing a group, and keeping the rooms that play now as a new one. */
function Groups({ home, speakers }: { home: Home; speakers: m.Speaker[] }) {
  const groups = m.groups(home, speakers);
  const [name, setName] = useState<string | null>(null);
  const chosen = speakers.filter((s) => s.chosen);
  const known = groups.find((g) => g.chosen);
  const [busy, setBusy] = useState(false);
  if (!groups.length) return null;
  return (
    <div className="mb-4 border-b border-border pb-4">
      <div role="group" aria-label="Groups" className="scroll-quiet -mx-6 flex gap-2 overflow-x-auto px-6 py-1">
        <GroupChips groups={groups} speakers={speakers} />
      </div>
      {name !== null ? (
        <form
          className="mt-3 grid gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            if (await act.saveGroup(name.trim(), chosen.map((s) => s.name))) setName(null);
            setBusy(false);
          }}
        >
          <label htmlFor="group-name" className="text-[13px] font-medium text-muted-foreground">
            Name for these {chosen.length} rooms
          </label>
          <div className="flex gap-2">
            <input
              id="group-name"
              autoFocus
              autoComplete="off"
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 min-w-0 flex-1 rounded-xl bg-secondary px-4 text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-foreground"
            />
            <Button className="press h-11 rounded-full px-5 text-[15px]" disabled={busy || !/[a-z0-9]/i.test(name)}>
              Save
            </Button>
          </div>
        </form>
      ) : known ? (
        !known.fixed && (
          <Button variant="link" className="mt-1 -mb-2 h-11 px-1 text-muted-foreground" onClick={() => void act.removeGroup(known)}>
            Remove the group {known.name}
          </Button>
        )
      ) : (
        chosen.length > 1 && (
          <Button variant="link" className="mt-1 -mb-2 h-11 px-1 text-foreground" onClick={() => setName('')}>
            Save these {chosen.length} rooms as a group
          </Button>
        )
      )}
    </div>
  );
}

function SignInSheet({ what, song }: { what: act.SignIn; song: { account: string | null; signIn: string } }) {
  const library = what === 'spotify-library';
  const { close } = useSheet();
  const [opened, setOpened] = useState(false);
  const [address, setAddress] = useState('');
  const [checking, setChecking] = useState(false);
  const waiting = song.account === 'waiting';
  const about =
    song.account === 'ready'
      ? library
        ? 'Signed in. Songs from Spotify now start here.'
        : 'Signed in. Emberline is now a speaker in your Spotify app.'
      : song.account === 'failed'
        ? 'Spotify did not accept that sign-in. Start again to get a new page.'
        : !waiting
          ? library
            ? 'Sign in once, and you can find and start songs from Spotify here.'
            : 'Sign in once, and Emberline appears as a speaker in your Spotify app.'
          : checking
            ? 'Checking with Spotify.'
            : opened
              ? 'Paste the address of the page that did not load.'
              : 'Agree on Spotify\u2019s page. It then sends you to a page that does not load. That is expected. Copy its address and come back.';
  return (
    <SheetFrame
      title="Play from Spotify"
      stage={<Thing kind="speaker" eager className={STAGE} light={song.account === 'ready' ? 1 : waiting ? 0.45 : 0} />}
      about={about}
    >
      {song.account === 'ready' ? (
        <Button className={PILL} onClick={close}>
          Done
        </Button>
      ) : !waiting ? (
        <Button className={PILL} onClick={() => void act.startSignIn(what)}>
          {song.account === 'failed' ? 'Start again' : 'Sign in to Spotify'}
        </Button>
      ) : !opened ? (
        <Button className={PILL} asChild>
          <a href={song.signIn || undefined} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => setOpened(true), 400)}>
            Open Spotify’s page
          </a>
        </Button>
      ) : (
        <form
          className="grid gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setChecking(true);
            const sent = await act.finishSignIn(what, address.trim());
            if (!sent) setChecking(false);
          }}
        >
          <label htmlFor="sign-in-address" className="text-[13px] font-medium text-muted-foreground">
            Address of that page
          </label>
          {/* Not a URL field: iPhones copy the address without its start, and that is fine. */}
          <input
            id="sign-in-address"
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="h-13 w-full rounded-xl bg-secondary px-4 font-mono text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-foreground"
          />
          <Button className={cn(PILL, 'mt-3')} disabled={checking}>
            Finish signing in
          </Button>
          <Button type="button" variant="link" className="h-11 text-[14px] text-muted-foreground" onClick={() => setOpened(false)}>
            Open Spotify’s page again
          </Button>
        </form>
      )}
    </SheetFrame>
  );
}

function JoinSheet({ id, name, code, kind }: { id: string; name: string; code: string | null; kind: ThingKind }) {
  const { close } = useSheet();
  const [state, setState] = useState<'asked' | 'busy' | 'done'>('asked');
  return (
    <SheetFrame
      title={name}
      stage={<Thing kind={kind} eager className={STAGE} light={state === 'done' ? 1 : 0} />}
      about={
        state === 'done'
          ? 'Connected. It is ready to play in time with your other rooms.'
          : `This new speaker wants to join your home.${code ? ' Check that it shows the same number.' : ''}`
      }
    >
      {code && state !== 'done' && <p className="mb-6 text-center font-mono text-[34px] leading-none tracking-[0.12em]">{code}</p>}
      <Button
        className={PILL}
        disabled={state === 'busy'}
        onClick={async () => {
          if (state === 'done') return close();
          setState('busy');
          setState((await act.letJoin(id)) ? 'done' : 'asked');
        }}
      >
        {state === 'done' ? 'Done' : state === 'busy' ? 'Connecting' : 'Connect'}
      </Button>
    </SheetFrame>
  );
}
