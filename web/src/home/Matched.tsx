/** What people can change once the speakers are measured: matched or not, each room's trim, and the
 * limits. */
import { useState } from 'react';
import { Choice, Fold } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import { SegmentSlider } from '@/components/SegmentSlider';
import { Switch } from '@/components/Switch';
import { send, type Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import { val } from './model';
import { Measure } from './pieces';
import { SIDES, isMatched, trimWords, type RoomSound, type SoundTold } from './sound';
import { SoundPicture } from './SoundPicture';
import { Stepper } from './Stepper';

const setSound = (what: object, now: [string, boolean | number][] = []) => send('/api/sound', what, now);
const setRoom = (id: string, what: object, now: [string, boolean | number][] = []) => send(`/api/room/${id}/sound`, what, now);

export const useSound = (home: Home) => useFetched<SoundTold>('/api/sound', ['sound.on', 'sound.ready', 'tune.stage'].map((id) => val(home, id)).join());

const trimOf = (home: Home, r: RoomSound) => {
  const now = val(home, `room.${r.id}.trim`);
  return typeof now === 'number' ? now : r.trim;
};

const Trim = ({ home, room: r }: { home: Home; room: RoomSound }) => (
  <Stepper label={`Loudness of ${r.name}`} value={Math.round(trimOf(home, r))} step={1} min={-12} max={12} say={trimWords} onChange={(trim) => void setRoom(r.id, { trim }, [[`room.${r.id}.trim`, trim]])} />
);

/** For all rooms. `near` are rooms that seem to hear each other, right after a measurement. */
export function Matched({ home, near = [] }: { home: Home; near?: string[] }) {
  const { data, again } = useSound(home);
  const on = isMatched(home);
  const night = val(home, 'sound.night');
  const quiet = val(home, 'sound.quiet') !== false;
  const [answered, setAnswered] = useState(false);
  if (!data) return null;
  const known = data.rooms.filter((r) => r.measured);
  const name = (id: string) => data.rooms.find((r) => r.id === id)?.name ?? id;
  const together = near.filter((id) => known.some((r) => r.id === id));
  // Only worth a question when one of them plays clearly lower than another.
  const lows = together.map((id) => data.rooms.find((r) => r.id === id)?.low_end ?? 0).filter(Boolean);
  const ask = !answered && !data.areas.length && lows.length > 1 && Math.min(...lows) < Math.max(...lows) * 0.7;
  const share = async (areas: string[][]) => {
    if (await setSound({ areas })) again();
  };
  return (
    <div className="grid gap-5">
      <div>
        <Choice label="How the rooms sound" value={on ? 'on' : 'off'} options={[['off', 'As they were'], ['on', 'Matched']]} onChange={(v) => void setSound({ on: v === 'on' }, [['sound.on', v === 'on']])} />
        <p className="mt-2 text-center text-[13px] leading-[18px] text-balance text-muted-foreground">Play some music and switch between them. The tone follows a few seconds later.</p>
      </div>
      {ask && (
        <div className="rounded-xl bg-secondary p-4">
          <p className="text-[15px] leading-5 font-medium">Do you hear {together.map(name).join(' and ')} at the same time?</p>
          <p className="mt-1 text-[13px] leading-[18px] text-muted-foreground">Then the one with the most bass plays it for all of them, and the small ones sound cleaner.</p>
          <div className="mt-3 flex gap-2">
            <Button variant="outline" className="h-11 flex-1 rounded-full text-[15px]" onClick={() => void share([together])}>Yes</Button>
            <Button variant="outline" className="h-11 flex-1 rounded-full text-[15px]" onClick={() => setAnswered(true)}>No</Button>
          </div>
        </div>
      )}
      <SoundPicture rooms={data.rooms} matched={on} />
      <ul>
        {known.map((r) => (
          <li key={r.id} className="border-t border-border py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 text-[15px] font-medium [overflow-wrap:anywhere]">{r.name}</span>
              <Switch on={r.on} label={`Match ${r.name}`} className="-mr-1.5" onChange={(matched) => void setRoom(r.id, { matched }).then(again)} />
            </div>
            {r.on && on && <Trim home={home} room={r} />}
          </li>
        ))}
      </ul>
      <div>
        <Fold title="Loudest at night" aside={typeof night === 'number' && night < 100 ? `${Math.round(night)}%` : 'No limit'}>
          <Measure label="From 22:00 to 08:00" value={typeof night === 'number' ? night : 100}>
            <SegmentSlider label="Loudest at night" min={5} value={typeof night === 'number' ? night : 100} onChange={(v) => void setSound({ night: v }, [['sound.night', v]])} />
          </Measure>
          <p className="mt-3 text-[13px] leading-[18px] text-muted-foreground">No room is made louder than this at night. At 100% there is no limit.</p>
        </Fold>
        <Fold title="Fuller sound when it is quiet" aside={quiet ? 'On' : 'Off'}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] leading-[18px] text-muted-foreground">Quiet music loses its bass first. This lifts the lowest and highest notes a little, and never when it is loud.</p>
            <Switch on={quiet} label="Fuller sound when it is quiet" onChange={(v) => void setSound({ quiet: v }, [['sound.quiet', v]])} />
          </div>
        </Fold>
        {data.areas.length > 0 && (
          <Fold title="Rooms that share the bass" aside={data.areas.map((a) => a.map(name).join(', ')).join(' / ')}>
            <Button variant="outline" className="h-11 rounded-full px-4 text-[14px]" onClick={() => void share([])}>Let every room play its own</Button>
          </Fold>
        )}
      </div>
    </div>
  );
}

/** For one speaker, on its own card. */
export function SpeakerSound({ home, id }: { home: Home; id: string }) {
  const { data, again } = useSound(home);
  const r = data?.rooms.find((x) => x.id === id);
  if (!r) return null;
  const on = isMatched(home) && r.on && r.measured;
  const most = val(home, `room.${id}.most`);
  const limit = typeof most === 'number' ? most : r.most;
  return (
    <Fold title="Sound" aside={on ? trimWords(trimOf(home, r)) : r.measured ? 'Not matched' : 'Not measured'}>
      {on && <Trim home={home} room={r} />}
      {!r.measured && <p className="text-[13px] leading-[18px] text-muted-foreground">Match the speakers with your phone, and the same volume is as loud here as in the other rooms.</p>}
      <p className="mt-5 mb-2 text-[13px] font-medium text-muted-foreground">This speaker is</p>
      <Choice label="This speaker is" value={r.sides} options={SIDES} onChange={(sides) => void setRoom(id, { sides }).then(again)} />
      <p className="mt-2 text-[13px] leading-[18px] text-muted-foreground">Left and right are for two equal speakers in one room.{r.measured ? '' : ' It counts once the rooms are matched.'}</p>
      <div className="mt-5">
        <Measure label="Never louder than" value={limit}>
          <SegmentSlider label="Highest volume of this speaker" min={5} className="h-11" value={limit} onChange={(v) => void setRoom(id, { most: v }, [[`room.${id}.most`, v]])} />
        </Measure>
      </div>
      <p className="mt-2 text-[13px] leading-[18px] text-muted-foreground">Counts on the speaker&rsquo;s own scale. Turning it up by hand still works.</p>
    </Fold>
  );
}
