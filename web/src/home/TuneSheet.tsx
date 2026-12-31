/** Puts the rooms in time and makes them equally loud and alike in tone, by ear: the phone listens
 * while the speakers take turns. */
import { Check, Mic } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/obsidian/button';
import { Choice } from '@/components/bits';
import { Dot } from '@/components/Dot';
import { SheetFrame, useSheet } from '@/components/Sheet';
import { MicrophoneError, Recorder } from '@/lib/recorder';
import { send, type Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';
import * as act from './actions';
import { CHIP } from './GroupChips';
import { Matched } from './Matched';
import * as m from './model';
import { fromElsewhere, isMatched, isReady, loudWords } from './sound';

const PILL = 'press h-13 w-full rounded-full text-[17px] tracking-[-0.015em]';
const MOST_ROOMS = 12;

export default function TuneSheet({ home }: { home: Home }) {
  const { close } = useSheet();
  const speakers = m.speakers(home);
  const stage = m.tuneStage(home);
  const [turn, setTurn] = useState(0);
  const { data } = useFetched<m.Tuning>('/api/tune', `${stage} ${turn}`);
  const [ticked, setTicked] = useState<string[]>([]);
  const [fixed, setFixed] = useState<string | null>(null);
  const [whole, setWhole] = useState(true);
  /** Somebody wants to measure although it was done before. */
  const [afresh, setAfresh] = useState(false);
  const [meddles, setMeddles] = useState(false);
  /** What was asked for last, for the moment before the server has said so. */
  const wholly = useRef(false);
  /** This phone started what is going on, so what the server says is about us. */
  const [mine, setMine] = useState(false);
  const [asking, setAsking] = useState(false);
  /** Asked for, but the last result still shows. It must not be taken for the new one. */
  const [begun, setBegun] = useState(false);
  const [problem, setProblem] = useState('');
  const recorder = useRef<Recorder | null>(null);
  const [open, setOpen] = useState(false);

  const shut = () => {
    recorder.current?.close();
    recorder.current = null;
    setOpen(false);
  };

  // The microphone closes on every way out: another card, the end of the page, or a failure.
  const running = mine && m.tuneRuns(stage);
  const leave = useRef(() => {});
  leave.current = () => {
    recorder.current?.close();
    recorder.current = null;
    if (running || begun) void fetch('/api/tune/stop', { method: 'POST', headers: { 'X-Emberline': '1' }, keepalive: true });
  };
  useEffect(() => {
    const gone = () => leave.current();
    addEventListener('pagehide', gone);
    return () => {
      removeEventListener('pagehide', gone);
      gone();
    };
  }, []);

  useEffect(() => {
    if (!begun || !m.tuneRuns(stage)) return;
    setBegun(false);
    setAsking(false);
    setMine(true);
  }, [stage, begun]);

  useEffect(() => {
    if (!mine) return;
    if (stage === 'playing') recorder.current?.keep();
    if (stage === 'waiting' && recorder.current) {
      const r = recorder.current;
      // Speakers that were too faint may play once more, so then it stays open until the result.
      const last = !wholly.current;
      if (last) recorder.current = null;
      void (last ? r.finish() : r.take()).then(async ({ rate, pcm }) => {
        if (last) setOpen(false);
        const said = await act.sendRecording(rate, pcm);
        if (said) setProblem(said);
      });
    }
    if (stage === 'done' || stage === 'failed') shut();
  }, [stage, mine]);

  const reference = fixed && ticked.includes(fixed) ? fixed : (ticked[0] ?? null);
  const start = async (rooms = ticked, more = false) => {
    setProblem('');
    setAsking(true);
    wholly.current = whole || more;
    try {
      recorder.current = await Recorder.open();
      setOpen(true);
      setMeddles(recorder.current.meddles);
      if (await send('/api/tune', { rooms, reference: more ? null : reference, ...(wholly.current ? { whole: true } : {}), ...(more ? { more } : {}) })) {
        setMine(false);
        return setBegun(true);
      }
      shut();
    } catch (e) {
      setProblem(e instanceof MicrophoneError ? e.message : 'The microphone could not be opened.');
    }
    setAsking(false);
  };
  const again = () => {
    setMine(false);
    setAfresh(true);
    setProblem('');
  };
  const music = m.nowPlaying(home).playing;
  const microphone = open && (
    <p className="mx-auto mb-6 flex w-fit items-center gap-2 rounded-full bg-secondary px-4 py-2 text-[13px] font-medium">
      <Mic className="size-4 text-status-down" aria-hidden />
      The microphone is on
    </p>
  );

  if (mine && m.tuneRuns(stage)) {
    return (
      <SheetFrame title="Match the speakers">
        <div className="grid min-h-[15rem] content-center pt-6 pb-8 text-center">
          {microphone}
          {stage === 'playing' ? (
            <Countdown key={data?.take ?? 1} seconds={data?.stage === 'playing' ? data.seconds : null} />
          ) : (
            <p aria-live="polite" className="text-[22px] font-semibold tracking-[-0.025em]">
              {stage === 'waking' ? 'Waking the speakers' : 'One moment'}
            </p>
          )}
          {stage === 'playing' && data?.stage === 'playing' && data.whole && (
            <p className="mx-auto mt-5 max-w-[32ch] text-[14px] leading-5 text-balance text-muted-foreground">
              {data.take === 2 ? 'The faint ones play once more, a little stronger.' : 'Each speaker makes a few soft sounds. Keep the phone still.'}
            </p>
          )}
          {stage === 'waking' && <p className="mt-2 text-[14px] text-muted-foreground">This takes up to half a minute. Stay where you usually listen.</p>}
          {problem && <p className="mt-3 text-[14px] text-status-down">{problem}</p>}
        </div>
        <Button variant="secondary" className={PILL} onClick={() => { shut(); void send('/api/tune/stop'); }}>
          Stop
        </Button>
      </SheetFrame>
    );
  }

  if (mine && stage === 'failed') {
    return (
      <SheetFrame title="Match the speakers">
        <p className="mx-auto max-w-[32ch] py-14 text-center text-[16px] leading-6 text-balance">
          {data?.stage === 'failed' ? m.tuneWhy(data.why) : 'One moment'}
          {data?.clipped && ` ${LOUD}`}
          {data?.why === 'changed' && meddles && ' It says that it evens out loudness or removes noise.'}
        </p>
        <Button className={PILL} onClick={again}>
          Try again
        </Button>
      </SheetFrame>
    );
  }

  const undo = () => void send('/api/tune/undo').then((ok) => { if (ok) again(); setTurn((n) => n + 1); });

  if (mine && stage === 'done' && data?.stage === 'done' && data.whole && !data.applied) {
    const missing = fromElsewhere(data.rooms);
    const good = data.rooms.filter((r) => r.sound === 'good');
    return (
      <SheetFrame title="Match the speakers" about={good.length > 1 ? 'This is how they reach you now.' : 'Only one room was heard well enough to match.'}>
        <ul className="mb-5">
          {data.rooms.map((r) => {
            const loud = loudWords(r);
            const time = m.tuneResult(r, data.reference);
            return (
              <li key={r.room} className="flex min-h-13 items-center justify-between gap-3 border-t border-border py-2 first:border-t-0">
                <span className="min-w-0 text-[15px] font-medium [overflow-wrap:anywhere]">{r.name}</span>
                <span className="shrink-0 text-right text-[14px] text-muted-foreground tabular-nums">
                  <span className="flex items-center justify-end gap-1.5">
                    <Dot tone={!loud.good ? 'down' : loud.words === 'As loud as most' ? 'up' : 'none'} />
                    {loud.words}
                  </span>
                  {loud.good && (time.off || r.tone === false) && <span className="block text-[13px]">{[time.off && time.words, r.tone === false && 'tone not clear'].filter(Boolean).join(', ')}</span>}
                </span>
              </li>
            );
          })}
        </ul>
        {data.clipped && <p className="mb-5 text-center text-[13px] leading-[18px] text-balance text-muted-foreground">{LOUD}</p>}
        {missing.length > 0 && (
          <div className="mb-5 rounded-xl bg-secondary p-4">
            <p className="text-[15px] leading-5 font-medium">{m.list(missing.map((r) => r.name))} could not be heard well here.</p>
            <p className="mt-1 text-[13px] leading-[18px] text-muted-foreground">Take the phone to where you listen there, and measure again. What was heard here still counts.</p>
            <Button variant="outline" className="mt-3 h-11 rounded-full px-4 text-[14px]" disabled={asking} onClick={() => void start(missing.map((r) => r.room), true)}>
              I am there now
            </Button>
          </div>
        )}
        <div className="grid gap-2">
          {good.length > 1 ? (
            <Button className={PILL} onClick={() => void send('/api/tune/apply').then(() => setTurn((n) => n + 1))}>
              Match them
            </Button>
          ) : (
            <Button className={PILL} onClick={again}>Try again</Button>
          )}
          {good.length > 1 && <Button variant="ghost" className="h-11 text-[15px]" onClick={again}>Not now</Button>}
        </div>
      </SheetFrame>
    );
  }

  if ((mine && stage === 'done' && data?.stage === 'done' && data.whole) || (isReady(home) && !afresh && !mine && !begun && !m.tuneRuns(stage))) {
    return (
      <SheetFrame title="Match the speakers" about={isMatched(home) ? `${mine ? 'Done. ' : ''}The same volume is equally loud in every room.` : 'The rooms play as they did before.'} tone={mine && isMatched(home) ? 'up' : undefined}>
        <Matched home={home} near={mine ? data?.near?.[0] : undefined} />
        <div className="mt-6 grid gap-2">
          {mine && <Button className={PILL} onClick={close}>Done</Button>}
          <Button variant={mine ? 'ghost' : 'secondary'} className={mine ? 'h-11 text-[15px]' : PILL} onClick={again}>Measure again</Button>
          {data?.can_undo && <Button variant="ghost" className="h-11 text-[15px]" onClick={undo}>Undo everything</Button>}
        </div>
      </SheetFrame>
    );
  }

  if (mine && stage === 'done') {
    const rooms = data?.stage === 'done' ? data.rooms : [];
    const off = rooms.some((r) => m.tuneResult(r, data?.reference).off);
    return (
      <SheetFrame
        title="Match the speakers"
        about={data?.applied ? 'Done. The rooms are in time here.' : off ? 'This is how they arrive where you are.' : 'The rooms that were heard are in time here.'}
        tone={data?.applied || !off ? 'up' : undefined}
      >
        <ul className="mb-6">
          {rooms.map((r) => {
            const { words, tone } = m.tuneResult(r, data?.reference);
            return (
              <li key={r.room} className="flex min-h-13 items-center justify-between gap-3 border-t border-border first:border-t-0">
                <span className="min-w-0 text-[15px] font-medium [overflow-wrap:anywhere]">{r.name}</span>
                <span className="flex shrink-0 items-center gap-1.5 text-[14px] text-muted-foreground tabular-nums">
                  <Dot tone={data?.applied && r.heard ? 'up' : tone} />
                  {data?.applied && r.heard ? 'In time' : words}
                </span>
              </li>
            );
          })}
        </ul>
        {data?.clipped && <p className="mb-5 text-center text-[13px] leading-[18px] text-balance text-muted-foreground">{LOUD}</p>}
        {data?.applied ? (
          <div className="grid gap-2">
            <Button className={PILL} onClick={again}>
              Check again
            </Button>
            <Button variant="ghost" className="h-11 text-[15px]" onClick={undo}>
              Undo
            </Button>
          </div>
        ) : off ? (
          <div className="grid gap-2">
            <Button className={PILL} onClick={() => void send('/api/tune/apply').then(() => setTurn((n) => n + 1))}>
              Correct
            </Button>
            <Button variant="ghost" className="h-11 text-[15px]" onClick={again}>
              Not now
            </Button>
          </div>
        ) : (
          <Button className={PILL} onClick={close}>
            Done
          </Button>
        )}
      </SheetFrame>
    );
  }

  return (
    <SheetFrame title="Match the speakers" about="Hold your phone where you usually listen. It hears how loud each speaker is, how it sounds and when it is heard.">
      <h3 className="text-[13px] font-medium text-muted-foreground">Rooms that play a soft sound</h3>
      <ul className="mt-1">
        {speakers.map((s) => {
          const on = ticked.includes(s.id);
          return (
            <li key={s.id} className="border-t border-border first:border-t-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                disabled={!on && ticked.length >= MOST_ROOMS}
                onClick={() => setTicked(on ? ticked.filter((id) => id !== s.id) : [...ticked, s.id])}
                className="flex min-h-13 w-full items-center gap-3 rounded-lg py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-foreground disabled:opacity-50"
              >
                <span className={cn('grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-200', on ? 'bg-foreground text-background' : 'shadow-[inset_0_0_0_1.5px_var(--text-tertiary)]')}>
                  {on && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1 text-[16px] [overflow-wrap:anywhere]">{s.name}</span>
                {s.delay ? <span className="text-[13px] text-muted-foreground tabular-nums">waits {Math.round(s.delay)} ms</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {ticked.length > 1 && (
        <>
          <h3 className="mt-5 text-[13px] font-medium text-muted-foreground">Which one stays as it is?</h3>
          <div role="group" aria-label="Room that stays as it is" className="scroll-quiet -mx-6 mt-1 flex gap-2 overflow-x-auto px-6 py-1">
            {speakers
              .filter((s) => ticked.includes(s.id))
              .map((s) => (
                <Button key={s.id} variant="outline" aria-pressed={reference === s.id} className={CHIP} onClick={() => setFixed(s.id)}>
                  {s.name}
                </Button>
              ))}
          </div>
        </>
      )}
      {ticked.length > 1 && (
        <Choice label="What to match" className="mt-5" value={whole ? 'all' : 'time'} options={[['all', 'Everything'], ['time', 'Only the time']]} onChange={(v) => setWhole(v === 'all')} />
      )}
      {problem && (
        <p role="alert" className="mt-5 text-center text-[14px] leading-5 text-balance text-status-down">
          {problem}
        </p>
      )}
      <div className="mt-6">
        {m.tuneRuns(stage) ? (
          <>
            <p className="mb-3 text-center text-[14px] text-balance text-muted-foreground">Another phone is measuring now.</p>
            <Button variant="secondary" className={PILL} onClick={() => void send('/api/tune/stop')}>
              Stop it
            </Button>
          </>
        ) : music ? (
          <>
            <p className="mb-3 text-center text-[14px] text-balance text-muted-foreground">Music has to pause while the speakers are measured.</p>
            <Button variant="secondary" className={PILL} onClick={() => void act.control('pause')}>
              Pause the music
            </Button>
          </>
        ) : (
          <Button className={PILL} disabled={ticked.length < 2 || asking} onClick={() => void start()}>
            {ticked.length < 2 ? 'Choose two rooms or more' : asking ? 'Allow the microphone' : whole ? 'Match loudness and sound' : 'Start'}
          </Button>
        )}
      </div>
      <p className="mt-4 text-center text-[13px] leading-[18px] text-balance text-muted-foreground">
        The microphone opens only when you press the button. The recording stays in memory on your home server and is deleted right after it is measured.
      </p>
      {data?.can_undo && !m.tuneRuns(stage) && (
        <Button variant="link" className="mt-1 h-11 w-full text-muted-foreground" onClick={() => void send('/api/tune/undo').then(() => setTurn((n) => n + 1))}>
          Undo the last correction
        </Button>
      )}
    </SheetFrame>
  );
}

const LOUD = 'It was a bit loud for the microphone. Move away from the speaker for a better result.';

function Countdown({ seconds }: { seconds: number | null }) {
  const [began] = useState(() => performance.now());
  const [, tick] = useState(0);
  const past = (performance.now() - began) / 1000;
  const left = seconds === null ? null : Math.max(0, Math.ceil(seconds - past));
  const over = left === 0;
  useEffect(() => {
    if (over) return;
    const t = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [over]);
  return (
    <div>
      <p className="text-[22px] font-semibold tracking-[-0.025em]">
        {/* Read out once, not every second. */}
        <span className="sr-only" role="status">{seconds !== null && `Please be quiet for ${Math.round(seconds)} seconds`}</span>
        <span aria-hidden>{left ? `Please be quiet for ${left} ${left === 1 ? 'second' : 'seconds'}` : 'Please be quiet'}</span>
      </p>
      <div className="mx-auto mt-5 h-1.5 w-full max-w-[18rem] overflow-hidden rounded-full bg-accent">
        <div className="h-full origin-left rounded-full bg-foreground transition-transform duration-300 ease-linear" style={{ transform: `scaleX(${seconds ? Math.min(1, past / seconds) : 0})` }} />
      </div>
    </div>
  );
}
