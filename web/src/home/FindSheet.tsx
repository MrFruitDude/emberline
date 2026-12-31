/** Looks for speakers on the home network when somebody opens it, and adds one. Nothing that is found
 * is touched before a person adds it. */
import { ChevronLeft } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FIELD, Fold, LABEL, Note, PILL, Unread } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import { SheetFrame, useSheet } from '@/components/Sheet';
import { Switch } from '@/components/Switch';
import { Thing } from '@/components/Thing';
import type { Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';
import * as act from './actions';
import * as m from './model';
import { STAGE } from './pieces';

const ROW = 'flex w-full items-center gap-4 py-2 text-left';

export default function FindSheet({ home }: { home: Home }) {
  const answer = useFetched<m.Newcomers>('/api/speakers/found', m.val(home, 'speakers.found'));
  const look = m.val(home, 'speakers.look');
  const [chosen, setChosen] = useState<m.Newcomer | null>(null);
  // Until the first look has begun, what is there is from another time.
  const [begun, setBegun] = useState(false);
  useEffect(() => {
    void act.lookForSpeakers().then((ok) => !ok && setBegun(true));
  }, []);
  useEffect(() => {
    if (look === 'looking') setBegun(true);
  }, [look]);
  if (chosen) return <AddOne home={home} speaker={chosen} back={() => setChosen(null)} />;

  // The answers are on their way for a moment after the look is over.
  const looking = !begun || look === 'looking' || answer.busy;
  const all = answer.data?.found ?? [];
  const fresh = all.filter((s) => !s.here && !s.problem);
  const not = all.filter((s) => !s.here && s.problem);
  const here = all.filter((s) => s.here);
  return (
    <SheetFrame
      title="Add a speaker"
      about={looking ? 'Looking around your home. This takes about five seconds.' : fresh.length ? 'Nothing plays on these until you add them.' : undefined}
      footer={
        <Button variant="secondary" className={PILL} disabled={looking} onClick={() => void act.lookForSpeakers()}>
          {looking ? 'Looking' : 'Look again'}
        </Button>
      }
    >
      {looking ? (
        <Unread of={{ failed: false, busy: true, again: answer.again }} pictures />
      ) : look === 'failed' ? (
        <Note>Emberline could not ask your home network. Check that its computer is connected.</Note>
      ) : !answer.data ? (
        <Unread of={answer} pictures />
      ) : (
        <>
          {fresh.length ? (
            <ul>
              {fresh.map((s) => (
                <li key={s.id} className="border-t border-border first:border-t-0">
                  <button type="button" data-found={s.id} onClick={() => setChosen(s)} className={cn(ROW, 'rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-foreground')}>
                    <span className="size-16 shrink-0">
                      <Thing kind={m.pictureOf(s)} className={cn('scale-[1.25]', s.kind === 'soundbar' && '-translate-y-[26%]')} />
                    </span>
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="text-[15px] leading-5 font-medium [overflow-wrap:anywhere]">{s.name}</span>
                      <span className="text-[13px] leading-[18px] text-muted-foreground [overflow-wrap:anywhere]">{m.newcomerWords(s)}</span>
                    </span>
                    <span aria-hidden className="shrink-0 rounded-full bg-secondary px-3.5 py-2 text-[14px] font-medium">
                      Add
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Note>{here.length ? 'No other speakers answered. Everything found is here already.' : 'No speakers answered. Switch them on, and check that they are on the same network.'}</Note>
          )}
          <div className="mt-4">
            {here.length > 0 && (
              <Fold title="Already here" aside={here.length}>
                <ul>
                  {here.map((s) => (
                    <li key={s.id} className="flex items-baseline justify-between gap-3 border-t border-border py-2.5 text-[15px] first:border-t-0">
                      <span className="min-w-0 [overflow-wrap:anywhere]">{s.name}</span>
                      <span className="shrink-0 text-[13px] text-muted-foreground">{s.here === s.name ? m.KINDS[s.kind] : `as ${s.here}`}</span>
                    </li>
                  ))}
                </ul>
              </Fold>
            )}
            {not.length > 0 && (
              <Fold title="Cannot be added" aside={not.length}>
                <ul>
                  {not.map((s) => (
                    <li key={s.id} className="grid gap-0.5 border-t border-border py-2.5 first:border-t-0">
                      <span className="text-[15px] [overflow-wrap:anywhere]">{s.name}</span>
                      <span className="text-[13px] leading-[18px] text-muted-foreground">{s.problem}.</span>
                    </li>
                  ))}
                </ul>
              </Fold>
            )}
          </div>
        </>
      )}
    </SheetFrame>
  );
}

function AddOne({ home, speaker: s, back }: { home: Home; speaker: m.Newcomer; back: () => void }) {
  const { close } = useSheet();
  const [room, setRoom] = useState(s.name);
  const [code, setCode] = useState('');
  const [state, setState] = useState<'asked' | 'busy' | 'done'>('asked');
  const [trouble, setTrouble] = useState('');
  const gaveUp = useRef(false);
  const stage = String(m.val(home, 'speakers.adding') ?? '');
  const why = String(m.val(home, 'speakers.adding_why') ?? '');
  // An older attempt may have left its end behind, so an end only counts after a beginning.
  const [begun, setBegun] = useState(false);
  const pairing = state === 'busy' && s.code;
  useEffect(() => {
    if (!pairing) return setBegun(false);
    if (['connecting', 'code', 'checking'].includes(stage)) return setBegun(true);
    if (!begun) return;
    if (stage === 'done') setState('done');
    if (stage === 'failed') {
      setState('asked');
      setCode('');
      setTrouble(gaveUp.current ? '' : why);
    }
  }, [pairing, stage, begun, why]);
  const asks = pairing && begun && stage === 'code';

  // Whoever leaves before a code is typed in gives up, or the speaker would wait for minutes.
  const waits = useRef(false);
  waits.current = pairing && begun && (stage === 'connecting' || stage === 'code');
  useEffect(
    () => () => {
      if (waits.current) void act.typeCode('');
    },
    []
  );
  const giveUp = () => {
    gaveUp.current = true;
    void act.typeCode('');
  };

  const add = async () => {
    gaveUp.current = false;
    setTrouble('');
    setState('busy');
    if (!(await act.addSpeaker(s.id, room.trim()))) return setState('asked');
    if (!s.code) setState('done');
  };
  const added = m.speakers(home).find((x) => x.name === room.trim());
  const tv = s.kind === 'tv';
  return (
    <SheetFrame
      title={state === 'done' ? room.trim() : s.name}
      stage={<Thing kind={m.pictureOf(s)} eager className={cn(STAGE, s.kind === 'soundbar' && '-mt-14')} light={state === 'done' && !tv ? 1 : 0} />}
      about={
        state === 'done'
          ? tv
            ? 'Added, and switched off. It only plays when you switch it on.'
            : 'Added. It plays along with the music.'
          : asks
            ? 'It shows a code now.'
            : pairing
              ? stage === 'checking'
                ? 'Checking the code with the speaker.'
                : 'Asking the speaker for its code.'
              : `${m.newcomerWords(s)}, over ${s.way === 'google' ? 'Google Cast' : 'AirPlay'}`
      }
    >
      {state === 'done' ? (
        <div className="grid grid-cols-1 gap-4">
          {tv && added && (
            <div className="flex items-center justify-between gap-3 border-y border-border py-2">
              <span className="text-[15px] font-medium">Play here</span>
              <Switch on={added.chosen} onChange={(on) => void act.chooseSpeaker(added.id, on)} label={`Play in ${added.name}`} className="-mr-1.5" />
            </div>
          )}
          <Button className={PILL} onClick={close}>
            Done
          </Button>
          <Button variant="ghost" className="h-11 text-[15px]" onClick={back}>
            Add another one
          </Button>
        </div>
      ) : asks ? (
        <form
          className="grid grid-cols-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void act.typeCode(code);
          }}
        >
          <label htmlFor="speaker-code" className={LABEL}>
            Code on the speaker
          </label>
          <input
            id="speaker-code"
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={12}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={cn(FIELD, 'h-16 text-center font-mono text-[30px] tracking-[0.12em]')}
          />
          <p className="text-[13px] leading-[18px] text-muted-foreground">It goes to the speaker once and is not kept.</p>
          <Button className={cn(PILL, 'mt-3')} disabled={!/^[\d ]*\d[\d ]*$/.test(code)}>
            Finish
          </Button>
          <Button type="button" variant="ghost" className="h-11 text-[15px]" onClick={giveUp}>
            Give up
          </Button>
        </form>
      ) : (
        <form
          className="grid grid-cols-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          {trouble && (
            <p role="alert" className="mb-2 text-center text-[14px] leading-5 text-balance text-status-down">
              {trouble}.
            </p>
          )}
          <label htmlFor="speaker-room" className={LABEL}>
            Name of its room
          </label>
          <input id="speaker-room" autoComplete="off" maxLength={64} value={room} onChange={(e) => setRoom(e.target.value)} disabled={state === 'busy'} className={FIELD} />
          {tv && <p className="text-[13px] leading-[18px] text-muted-foreground">A TV starts switched off, and is not one of “All speakers”. You can change both later.</p>}
          {s.code && <p className="text-[13px] leading-[18px] text-muted-foreground">It will give you a code, which you type in here.</p>}
          <Button className={cn(PILL, 'mt-3')} disabled={state === 'busy' || !/[a-z0-9]/i.test(room)}>
            {state === 'busy' ? 'One moment' : trouble ? 'Try again' : 'Add'}
          </Button>
          <Button type="button" variant="ghost" className="h-11 text-[15px]" disabled={state === 'busy'} onClick={back}>
            <ChevronLeft aria-hidden />
            Back to the list
          </Button>
        </form>
      )}
    </SheetFrame>
  );
}
