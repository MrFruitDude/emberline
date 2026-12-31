/** What is inside each card. This file loads after the first screen. */
import { Minus, Plus } from 'lucide-react';
import NumberFlow from '@number-flow/react';
import { lazy, Suspense, useRef, useState } from 'react';
import { PILL, Unread, Waiting } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import { Sheet, SheetFrame, useSheet } from '@/components/Sheet';
import { Thing } from '@/components/Thing';
import { useHome, type Home } from '@/lib/home';
import { cn } from '@/lib/utils';
import * as act from './actions';
import * as m from './model';
import { BackupSheet, LogSheet, RulesSheet, ShoppingSheet, useRules } from './house';
import { LampSheet } from './LampSheet';
import { Past } from './Past';
import { STAGE } from './pieces';
import { SensorSheet } from './SensorSheet';
import { JoinSheet, Rooms, SpeakerSheet } from './speakers';
import { WeatherSheet } from './WeatherSheet';
import type { Open } from './App';

// Larger cards have files of their own, so that a lamp's card does not wait for the music library.
const MusicSheet = lazy(() => import('./music/MusicSheet'));
const FindSheet = lazy(() => import('./FindSheet'));
const TuneSheet = lazy(() => import('./TuneSheet'));
const RuleSheet = lazy(() => import('./RuleSheet').then((x) => ({ default: x.RuleSheet })));

export default function OpenSheet({ open, onOpen, onClosed }: { open: Open; onOpen: (o: Open) => void; onClosed: () => void }) {
  const home = useHome();
  return (
    <Sheet onClosed={onClosed} tall={open.kind === 'music'}>
      <Suspense
        fallback={
          <SheetFrame title="One moment">
            <Waiting />
          </SheetFrame>
        }
      >
        <Content open={open} home={home} onOpen={onOpen} />
      </Suspense>
    </Sheet>
  );
}

function Content({ open, home, onOpen }: { open: Open; home: Home; onOpen: (o: Open) => void }) {
  // A card stays readable while it leaves, also when its thing has just disappeared.
  const joined = useRef(open.kind === 'join' ? m.joining(home).find((j) => j.id === open.id) : undefined);
  switch (open.kind) {
    case 'light': {
      const lamp = m.lamps(home).find((l) => l.id === open.id);
      return lamp ? <LampSheet home={home} lamp={lamp} /> : <Gone />;
    }
    case 'group': {
      const lamp = m.lightRooms(home).find((l) => l.id === open.id);
      return lamp ? <LampSheet home={home} lamp={lamp} /> : <Gone />;
    }
    case 'speaker': {
      const s = m.speakers(home).find((x) => x.id === open.id);
      return s ? <SpeakerSheet home={home} speaker={s} song={m.song(home)} /> : <Gone />;
    }
    case 'sensor': {
      const s = m.sensors(home).find((x) => x.name === open.id);
      return s ? <SensorSheet sensor={s} /> : <Gone />;
    }
    case 'thermostat': {
      const t = m.thermostats(home).find((x) => x.id === open.id);
      return t ? <ThermostatSheet of={t} /> : <Gone />;
    }
    case 'music':
      return <MusicSheet home={home} rooms={<Rooms home={home} onFind={() => onOpen({ kind: 'find' })} />} onSignIn={() => onOpen({ kind: 'library-sign-in' })} />;
    case 'find':
      return <FindSheet home={home} />;
    case 'tune':
      return <TuneSheet home={home} />;
    case 'shopping':
      return <ShoppingSheet home={home} />;
    case 'log':
      return <LogSheet />;
    case 'rules':
      return <RulesSheet home={home} onOpen={onOpen} />;
    case 'rule':
      return <OneRule key={open.id} home={home} id={open.id} back={() => onOpen({ kind: 'rules' })} />;
    case 'backup':
      return <BackupSheet home={home} />;
    case 'weather':
      return <WeatherSheet home={home} />;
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

/** A rule is read afresh, so that nobody changes an old copy. */
function OneRule({ home, id, back }: { home: Home; id: string; back: () => void }) {
  const rules = useRules(home);
  if (!id) return <RuleSheet home={home} back={back} />;
  if (!rules.data) {
    return (
      <SheetFrame title="Rule">
        <Unread of={rules} />
      </SheetFrame>
    );
  }
  const item = rules.data.find((r) => r.id === id);
  return item ? <RuleSheet home={home} item={item} back={back} /> : <Gone />;
}

const Gone = () => <SheetFrame title="Not here any more" about="This was just removed from your home." />;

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
        <Past title="Temperature" series={{ id: `hilo.${t.id}.temperature`, goal: `hilo.${t.id}.target` }} say={m.degrees} />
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
      <Past title="Power" series={{ id: `hilo.${id}.power` }} say={kw} floor={0} />
    </SheetFrame>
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
