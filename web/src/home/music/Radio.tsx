/** My Radio: songs the person likes, for ever, with clips of a station between them. */
import { Play, Square } from 'lucide-react';
import { Fold } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import { Switch } from '@/components/Switch';
import type { Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';
import * as act from '../actions';
import { CHIP } from '../GroupChips';
import * as m from '../model';
import { Stepper } from '../Stepper';

export interface RadioAnswer {
  stations: { id: string; name: string; clips: number }[];
  station: string;
  every: number;
  blend: boolean;
  level_clips?: boolean;
  level_songs?: boolean;
}
export const useRadio = (home: Home) => useFetched<RadioAnswer>(m.radio(home).known ? '/api/music/radio' : null, m.radio(home).station);

export function RadioCard({ home }: { home: Home }) {
  const { data } = useRadio(home);
  const radio = m.radio(home);
  if (!data?.stations.length) return null;
  const on = radio.station !== '';
  const mine = radio.station === 'any';
  const chosen = data.stations.find((s) => s.id === radio.station);
  const onAir = data.stations.find((s) => s.id === radio.onAir)?.name ?? radio.onAir;
  return (
    <section aria-labelledby="radio-title" id="radio" className="mb-5 grid grid-cols-1 gap-4 rounded-2xl bg-[var(--bg-quinary)] p-5">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h3 id="radio-title" className="text-[22px] leading-7 font-semibold tracking-[-0.03em]">
            {chosen?.name ?? 'My Radio'}
          </h3>
          <p aria-live="polite" className="mt-0.5 text-[14px] leading-5 text-muted-foreground">
            {!on ? 'Songs you like, with clips between them. It never ends.' : mine && onAir ? `On now, with ${onAir}` : 'On now'}
          </p>
        </div>
        {on ? (
          <Button variant="secondary" size="icon" className="press size-14 rounded-full" aria-label="Turn the radio off. The music goes on" title="Turn the radio off" onClick={() => void act.playRadio('')}>
            <Square className="size-5" fill="currentColor" strokeWidth={0} aria-hidden />
          </Button>
        ) : (
          <Button size="icon" className="press size-14 rounded-full" aria-label="Play My Radio" onClick={() => void act.playRadio('any')}>
            <Play className="size-6 translate-x-[6%]" fill="currentColor" strokeWidth={0} aria-hidden />
          </Button>
        )}
      </div>
      <div role="group" aria-label="Stations of the radio" className="scroll-quiet -mx-5 flex gap-2 overflow-x-auto px-5 py-1">
        {on && (
          <Button variant="outline" aria-pressed={mine} className={CHIP} onClick={() => void act.playRadio('any')}>
            My Radio
          </Button>
        )}
        {data.stations.map((s) => (
          <Button key={s.id} data-station={s.id} variant="outline" aria-pressed={s.id === radio.station} className={CHIP} onClick={() => void act.playRadio(s.id)}>
            {s.name}
          </Button>
        ))}
      </div>
    </section>
  );
}

/** How one song leads to the next, for everything that plays. */
export function Between({ home }: { home: Home }) {
  const now = m.nowPlaying(home);
  const { data } = useRadio(home);
  const radio = m.radio(home);
  const row = 'flex min-h-13 items-center justify-between gap-3 border-t border-border';
  const every = radio.every ?? data?.every ?? 0;
  return (
    <div className="mt-6">
      <Fold title="Between songs" aside={now.crossfade ? `Crossfade ${Math.round(now.crossfade)} s` : 'No crossfade'}>
        <p className="pb-1 text-[13px] leading-[18px] text-muted-foreground">Crossfade lets songs run into each other.</p>
        <Stepper label="Crossfade" value={Math.round(now.crossfade)} step={1} min={0} max={12} say={(n) => (n ? `${n} s` : 'Off')} onChange={(n) => void act.crossfade(n)} />
        {data && (
          <div className="mt-4 grid grid-cols-1">
            <div className="border-t border-border py-3">
              <p className="mb-1 text-[15px] font-medium">Clips of the radio</p>
              <Stepper label="Songs between clips" value={every} step={1} min={0} max={20} say={(n) => (n === 0 ? 'None' : n === 1 ? 'After every song' : `After every ${n} songs`)} onChange={(n) => void act.setRadio({ every: n })} />
            </div>
            <div className={row}>
              <span className="text-[15px]">Blend songs from Spotify, keeping voices apart</span>
              <Switch on={radio.blend ?? data.blend} onChange={(blend) => void act.setRadio({ blend })} label="Blend songs from Spotify" className="-mr-1.5" />
            </div>
            <div className={row}>
              <span className="text-[15px]">Clips as loud as the song before</span>
              <Switch on={radio.levelClips ?? data.level_clips ?? false} onChange={(level_clips) => void act.setRadio({ level_clips })} label="Clips as loud as the song before" className="-mr-1.5" />
            </div>
            {data.level_songs !== undefined && (
              <div className={row}>
                <span className="text-[15px]">All songs equally loud</span>
                <Switch on={radio.levelSongs ?? data.level_songs} onChange={(level_songs) => void act.setRadio({ level_songs })} label="All songs equally loud" className="-mr-1.5" />
              </div>
            )}
          </div>
        )}
      </Fold>
    </div>
  );
}
