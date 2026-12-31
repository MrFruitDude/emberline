/** One speaker, the rooms together, their groups, and speakers that ask to join. */
import NumberFlow from '@number-flow/react';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { FIELD, Fold, LABEL, PILL, Sure } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import { SegmentSlider } from '@/components/SegmentSlider';
import { SheetFrame, useSheet } from '@/components/Sheet';
import { Switch } from '@/components/Switch';
import { Thing, type ThingKind } from '@/components/Thing';
import type { Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';
import * as act from './actions';
import { GroupChips } from './GroupChips';
import * as m from './model';
import { SpeakerSound } from './Matched';
import { Measure, STAGE } from './pieces';
import { Stepper } from './Stepper';

interface Told {
  rooms: { id: string; name: string; own_name: string; way: string; off_ms?: number | null; worst_ms?: number | null; seconds_ago?: number | null }[];
  refused: { id: string; name: string }[];
}
const WAYS: Record<string, string> = { google: 'Google Cast', airplay: 'AirPlay', joined: 'Joined by itself' };

/** Renames something in place. */
function Name({ label, value, onSave }: { label: string; value: string; onSave: (name: string) => Promise<boolean> }) {
  const [name, setName] = useState(value);
  const [busy, setBusy] = useState(false);
  const fresh = name.trim();
  return (
    <form
      className="grid grid-cols-1 gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onSave(fresh);
        setBusy(false);
      }}
    >
      <label className={LABEL}>
        {label}
        <span className="mt-2 flex gap-2">
          <input autoComplete="off" maxLength={64} value={name} onChange={(e) => setName(e.target.value)} className={cn(FIELD, 'h-11 flex-1 font-normal text-foreground')} />
          <Button variant="outline" className="press h-11 rounded-full px-4 text-[14px] text-foreground" disabled={busy || fresh === value || !/[a-z0-9]/i.test(fresh)}>
            Rename
          </Button>
        </span>
      </label>
    </form>
  );
}

/** What a speaker says about keeping time, in words. */
export function timeWords(r?: { off_ms?: number | null; worst_ms?: number | null; seconds_ago?: number | null }) {
  if (typeof r?.off_ms !== 'number') return 'This speaker has not said how well it keeps time. Match the speakers to measure it.';
  const near = (n: number) => (n < 0.1 ? 'less than 0.1 ms' : `${n.toLocaleString('en-CA', { maximumFractionDigits: 1 })} ms`);
  const ago = r.seconds_ago ?? 0;
  const when = ago < 90 ? 'just now' : ago < 5400 ? `${Math.round(ago / 60)} minutes ago` : `${Math.round(ago / 3600)} hours ago`;
  return `By its own word, ${when}: ${near(r.off_ms)} off on average, ${near(r.worst_ms ?? r.off_ms)} at worst. Nobody hears less than 5 ms.`;
}

export function SpeakerSheet({ home, speaker: s, song }: { home: Home; speaker: m.Speaker; song: ReturnType<typeof m.song> }) {
  const { close } = useSheet();
  const told = useFetched<Told>('/api/speakers', m.val(home, 'music.playing'));
  const about = told.data?.rooms.find((r) => r.id === s.id);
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
      <div className="mt-6">
        <Fold title="Timing" aside={s.delay ? `${m.signed(s.delay)} ms` : 'As it is'}>
          <Stepper label="Delay" value={s.delay ?? 0} step={5} min={-500} max={2500} say={(n) => (n ? `${Math.abs(n)} ms ${n > 0 ? 'later' : 'earlier'}` : 'With the others')} onChange={(ms) => void act.setDelay(s.id, ms)} />
          <p className="mt-3 text-[13px] leading-[18px] text-muted-foreground">Later when this room is heard too early. {timeWords(about)}</p>
        </Fold>
        <SpeakerSound home={home} id={s.id} />
        <div className="flex min-h-13 items-center justify-between gap-3 border-t border-border">
          <span className="text-[15px] font-medium">One of “All speakers”</span>
          <Switch on={s.withAll} onChange={(on) => void act.putWithAll(s.id, on)} label="One of All speakers" />
        </div>
        <Fold title="Name and connection" aside={about && WAYS[about.way]}>
          <Name key={s.name} label="Name of this room" value={s.name} onSave={(name) => act.renameRoom(s.id, name)} />
          {about && about.own_name !== s.name && <p className="mt-3 text-[13px] leading-[18px] text-muted-foreground">The speaker calls itself {about.own_name}.</p>}
          <p className="mt-4 text-[13px] leading-[18px] text-muted-foreground">Taking a speaker out also takes it out of its groups. Nothing plays on it any more.</p>
          <Sure className="-ml-3" text="Take this speaker out" sure={`Yes, take out ${s.name}`} onSure={async () => (await act.removeRoom(s.id)) && close()} />
        </Fold>
      </div>
    </SheetFrame>
  );
}

export function Rooms({ home, onFind }: { home: Home; onFind: () => void }) {
  const rooms = m.speakers(home);
  const { playing } = m.song(home);
  const heard = rooms.filter((r) => r.chosen && r.volume !== null);
  const loudest = Math.max(0, ...heard.map((r) => r.volume ?? 0));
  const told = useFetched<Told>('/api/speakers', rooms.map((r) => r.id).join());
  const refused = told.data?.refused ?? [];
  return (
    <>
      <Groups home={home} speakers={rooms} />
      {heard.length > 1 && (
        <div className="mb-4 border-b border-border pb-4">
          <Measure label="All rooms together" value={loudest}>
            <SegmentSlider className="h-11" label="Volume of all rooms together" value={loudest} onChange={(v) => void act.setAllVolumes(v)} />
          </Measure>
        </div>
      )}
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
            {s.chosen && s.volume !== null && <SegmentSlider className="mt-1 h-11" label={`Volume in ${s.name}`} value={s.volume} onChange={(v) => void act.setVolume(s.id, v)} />}
          </li>
        ))}
      </ul>
      <Button variant="outline" className="press mt-4 h-11 w-full rounded-full text-[14px]" onClick={onFind}>
        Add a speaker
      </Button>
      {refused.length > 0 && (
        <div className="mt-4">
          <Fold title="Turned away" aside={refused.length}>
            <ul>
              {refused.map((g) => (
                <li key={g.id} className="flex min-h-12 items-center justify-between gap-3">
                  <span className="min-w-0 text-[15px] [overflow-wrap:anywhere]">{g.name}</span>
                  <Button variant="outline" className="press h-11 rounded-full px-4 text-[14px]" onClick={() => void act.answerJoin(g.id, true, g.name).then(told.again)}>
                    Let it in
                  </Button>
                </li>
              ))}
            </ul>
          </Fold>
        </div>
      )}
    </>
  );
}

/** Choosing a group, making one of the rooms that play now, and changing one. */
function Groups({ home, speakers }: { home: Home; speakers: m.Speaker[] }) {
  const groups = m.groups(home, speakers);
  const [form, setForm] = useState<{ group?: m.Group } | null>(null);
  const chosen = speakers.filter((s) => s.chosen);
  const known = groups.find((g) => g.chosen && !g.fixed) ?? groups.find((g) => g.chosen);
  if (!groups.length) return null;
  return (
    <div className="mb-4 border-b border-border pb-4">
      <div role="group" aria-label="Groups" className="scroll-quiet -mx-6 flex gap-2 overflow-x-auto px-6 py-1">
        <GroupChips groups={groups} speakers={speakers} />
      </div>
      {form ? (
        <GroupForm speakers={speakers} group={form.group} chosen={chosen} done={() => setForm(null)} />
      ) : known && !known.fixed ? (
        <Button variant="link" className="mt-1 -mb-2 h-11 px-1 text-foreground" onClick={() => setForm({ group: known })}>
          Change the group {known.name}
        </Button>
      ) : (
        !known &&
        chosen.length > 1 && (
          <Button variant="link" className="mt-1 -mb-2 h-11 px-1 text-foreground" onClick={() => setForm({})}>
            Save these {chosen.length} rooms as a group
          </Button>
        )
      )}
    </div>
  );
}

function GroupForm({ speakers, group, chosen, done }: { speakers: m.Speaker[]; group?: m.Group; chosen: m.Speaker[]; done: () => void }) {
  const [name, setName] = useState(group?.name ?? '');
  const [rooms, setRooms] = useState(group?.rooms ?? chosen.map((s) => s.id));
  const [spotify, setSpotify] = useState(group?.spotify ?? false);
  const [busy, setBusy] = useState(false);
  const names = speakers.filter((s) => rooms.includes(s.id)).map((s) => s.name);
  return (
    <form
      className="mt-3 grid grid-cols-1 gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        if (await act.saveGroup(name.trim(), names, { old: group, spotify })) done();
        else setBusy(false);
      }}
    >
      <label htmlFor="group-name" className={LABEL}>
        {group ? 'Name of the group' : `Name for these ${names.length} rooms`}
      </label>
      <input id="group-name" autoFocus autoComplete="off" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} className={cn(FIELD, 'h-11')} />
      <ul className="mt-1">
        {speakers.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={rooms.includes(s.id)}
              onClick={() => setRooms(rooms.includes(s.id) ? rooms.filter((r) => r !== s.id) : [...rooms, s.id])}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg text-left text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-foreground"
            >
              <span className={cn('grid size-6 shrink-0 place-items-center rounded-md', rooms.includes(s.id) ? 'bg-foreground text-background' : 'shadow-[inset_0_0_0_1.5px_var(--text-tertiary)]')}>
                {rooms.includes(s.id) && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
              </span>
              <span className="min-w-0 [overflow-wrap:anywhere]">{s.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[14px] leading-[18px]">
          A speaker of its own in the Spotify app
        </span>
        <Switch on={spotify} onChange={setSpotify} label="A speaker of its own in the Spotify app" className="-mr-1.5" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button className="press h-11 rounded-full px-5 text-[15px]" disabled={busy || !names.length || !/[a-z0-9]/i.test(name)}>
          Save
        </Button>
        <Button type="button" variant="ghost" className="h-11 px-3 text-[14px]" onClick={done}>
          Cancel
        </Button>
        {group && <Sure className="ml-auto" text="Remove group" sure={`Yes, remove ${group.name}`} onSure={async () => (await act.removeGroup(group)) && done()} />}
      </div>
    </form>
  );
}

export function JoinSheet({ id, name, code, kind }: { id: string; name: string; code: string | null; kind: ThingKind }) {
  const { close } = useSheet();
  const [room, setRoom] = useState(name);
  const [state, setState] = useState<'asked' | 'busy' | 'done'>('asked');
  const answer = async (accept: boolean) => {
    setState('busy');
    if (!(await act.answerJoin(id, accept, room.trim()))) return setState('asked');
    if (accept) setState('done');
    else close();
  };
  return (
    <SheetFrame
      title={state === 'done' ? room.trim() : name}
      stage={<Thing kind={kind} eager className={STAGE} light={state === 'done' ? 1 : 0} />}
      about={
        state === 'done'
          ? 'Connected. It is ready to play in time with your other rooms.'
          : `This ${kind === 'display' ? 'display' : 'speaker'} wants to join your home. It can only play sound here, never control anything.${code ? ' Check that it shows the same number.' : ''}`
      }
    >
      {state === 'done' ? (
        <Button className={PILL} onClick={close}>
          Done
        </Button>
      ) : (
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void answer(true);
          }}
        >
          {code && <p className="mb-4 text-center font-mono text-[34px] leading-none tracking-[0.08em]">{code}</p>}
          <label htmlFor="join-room" className={LABEL}>
            Name of its room
          </label>
          <input id="join-room" autoComplete="off" maxLength={64} value={room} onChange={(e) => setRoom(e.target.value)} className={FIELD} />
          <Button className={cn(PILL, 'mt-3')} disabled={state === 'busy' || !/[a-z0-9]/i.test(room)}>
            {state === 'busy' ? 'Connecting' : 'Let it in'}
          </Button>
          <Button type="button" variant="ghost" className="h-11 text-[15px]" disabled={state === 'busy'} onClick={() => void answer(false)}>
            Turn it away
          </Button>
        </form>
      )}
    </SheetFrame>
  );
}
