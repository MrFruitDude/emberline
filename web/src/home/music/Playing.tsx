import { Heart, MicVocal, Radio, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/obsidian/button';
import { Thing } from '@/components/Thing';
import { useFetched } from '@/lib/useFetched';
import type { Home } from '@/lib/home';
import { cn } from '@/lib/utils';
import * as act from '../actions';
import * as m from '../model';
import { Art } from './Art';
import { Lyrics } from './Lyrics';
import { PlayButton } from './PlayButton';
import { RadioCard } from './Radio';

export interface QueueAnswer {
  rows: { id: number; item: m.MusicItem; /** The radio added it. */ radio?: boolean }[];
  now: number;
  /** The list that goes on for ever, while one plays. */
  endless?: string;
}
export const useQueue = (home: Home) => useFetched<QueueAnswer>('/api/music/queue', m.val(home, 'music.queue'));

const NEXT_REPEAT = { off: 'all', all: 'one', one: 'off' } as const;
const REPEAT_WORDS = { off: 'Repeat is off', all: 'Repeats the queue', one: 'Repeats this song' };

export function Playing({ home, onRooms, onArtist }: { home: Home; onRooms: () => void; onArtist: (name: string) => void }) {
  const now = m.nowPlaying(home);
  const { data: queue } = useQueue(home);
  const heard = m.speakers(home).filter((s) => s.chosen);
  const item = now.source === 'spotify' ? undefined : queue?.rows[queue.now]?.item;
  const [loved, setLoved] = useState<Record<string, boolean>>({});
  const [words, setWords] = useState(false);
  const knows = m.canMatch(home);
  // A song without a picture may have one in an open directory.
  const bare = knows && !now.art && item?.kind === 'track';
  const { data: found } = useFetched<{ state: string; art: string }>(bare ? `/api/music/art?uri=${encodeURIComponent(item.uri)}` : null, m.val(home, 'music.facts'));
  const radio = m.radio(home);
  const canSing = knows && ['track', 'spotify', 'station'].includes(now.source);
  const love = item && (loved[item.uri] ?? item.favourite);
  const mode = 'press size-11 rounded-full text-muted-foreground aria-pressed:text-foreground aria-pressed:bg-secondary';
  if (!now.title) {
    return (
      <div className="grid grid-cols-1 justify-items-center pb-6 text-center">
        <div className="w-full text-left">
          <RadioCard home={home} />
        </div>
        <Thing kind="speaker" eager className="w-[min(17.5rem,72vw,36vh)]" />
        <p className="text-[20px] font-semibold tracking-[-0.02em]">Nothing is playing</p>
        <p className="mt-1 max-w-[32ch] text-[14px] leading-5 text-balance text-muted-foreground">
          Choose something in the library, or pick Emberline as the speaker in your Spotify app.
        </p>
        {now.problem && <p className="mt-3 text-[14px] leading-5 text-status-down">{now.problem}</p>}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 justify-items-center">
      {words && canSing ? (
        <div className="w-full">
          <Lyrics home={home} />
        </div>
      ) : (
        <Art src={now.art || (bare ? (found?.art ?? '') : '')} kind={now.source} className="aspect-square w-[min(19rem,74vw,38vh)] rounded-2xl shadow-card">
          <Thing kind="speaker" eager className="w-full" light={now.playing ? 1 : 0} />
        </Art>
      )}
      <div className={cn('flex w-full items-center gap-1', words && canSing ? 'sticky bottom-0 z-10 bg-card py-3' : 'mt-6')}>
        <div className="min-w-0 flex-1">
          <p id="now-title" className="text-[22px] leading-7 font-semibold tracking-[-0.025em] text-balance [overflow-wrap:anywhere]">
            {now.title}
          </p>
          {knows && now.artists ? (
            <p className="-ml-1 flex flex-wrap text-[15px] leading-5 text-muted-foreground">
              {m.artistsOf(now).map((name) => (
                <button key={name} type="button" onClick={() => onArtist(name)} aria-label={`About ${name}`} className="min-h-11 rounded-md px-1 text-left underline-offset-4 outline-none [overflow-wrap:anywhere] hover:underline focus-visible:ring-2 focus-visible:ring-foreground">
                  {name}
                </button>
              ))}
            </p>
          ) : (
            <p className="text-[15px] leading-5 text-muted-foreground [overflow-wrap:anywhere]">{now.about || (now.source === 'spotify' ? 'From Spotify' : '')}</p>
          )}
          {radio.station && (
            <p className="flex items-center gap-1.5 text-[13px] leading-[18px] text-muted-foreground">
              <Radio className="size-3.5" aria-hidden />
              {radio.station === 'any' ? 'My Radio' : 'Radio'}
            </p>
          )}
        </div>
        {canSing && (
          <Button variant="ghost" size="icon" className={mode} aria-label="Lyrics" aria-pressed={words} onClick={() => setWords(!words)}>
            <MicVocal className="size-5" aria-hidden />
          </Button>
        )}
        {item && item.kind !== 'clip' && (
          <Button
            variant="ghost"
            size="icon"
            className="press size-11"
            aria-label="Favourite"
            aria-pressed={love}
            onClick={() => {
              setLoved({ ...loved, [item.uri]: !love });
              void act.love({ uri: item.uri }, !love);
            }}
          >
            <Heart className="size-5" fill={love ? 'currentColor' : 'none'} aria-hidden />
          </Button>
        )}
      </div>
      <Progress now={now} />
      <div className="mt-4 flex w-full items-center justify-between">
        <Button variant="ghost" size="icon" className={mode} aria-label="Shuffle" aria-pressed={now.shuffle} disabled={now.source === 'spotify'} onClick={() => void act.shuffle(!now.shuffle)}>
          <Shuffle className="size-5" aria-hidden />
        </Button>
        <Button variant="ghost" size="icon" className="press size-14" aria-label="Previous" disabled={!now.canSkip} onClick={() => void act.control('previous')}>
          <SkipBack className="size-7" fill="currentColor" aria-hidden />
        </Button>
        <PlayButton now={now} className="size-[72px] [&_svg]:size-8" />
        <Button variant="ghost" size="icon" className="press size-14" aria-label="Next" disabled={!now.canSkip} onClick={() => void act.control('next')}>
          <SkipForward className="size-7" fill="currentColor" aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={mode}
          aria-label={REPEAT_WORDS[now.repeat]}
          aria-pressed={now.repeat !== 'off'}
          disabled={now.source === 'spotify'}
          onClick={() => void act.repeat(NEXT_REPEAT[now.repeat])}
        >
          {now.repeat === 'one' ? <Repeat1 className="size-5" aria-hidden /> : <Repeat className="size-5" aria-hidden />}
        </Button>
      </div>
      {!now.canSkip && <p className="mt-3 text-center text-[13px] leading-[18px] text-muted-foreground">Skip songs in the Spotify app.</p>}
      {now.problem && <p className="mt-3 text-center text-[14px] leading-5 text-status-down">{now.problem}</p>}
      <div className="mt-6 flex max-w-full gap-2">
        <Button variant="outline" className="press h-11 min-w-0 shrink rounded-full px-5 text-[14px]" onClick={onRooms}>
          <span className="truncate">{heard.length === 0 ? 'Choose rooms' : heard.length > 2 ? `In ${heard.length} rooms` : `In ${heard.map((s) => s.name).join(' and ')}`}</span>
        </Button>
        <Button variant="outline" className="press h-11 rounded-full px-5 text-[14px]" onClick={() => void act.stop()}>
          <Square className="size-3" fill="currentColor" strokeWidth={0} aria-hidden />
          Stop
        </Button>
      </div>
    </div>
  );
}

/** How far it is. It counts only while something plays and this card is open. */
function Progress({ now }: { now: m.Now }) {
  const [, tick] = useState(0);
  const [mine, setMine] = useState<number | null>(null);
  const moves = now.playing && now.length > 0;
  useEffect(() => {
    if (!moves) return;
    const t = setInterval(() => !document.hidden && tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [moves]);
  useEffect(() => setMine(null), [now.started, now.position]);
  if (!now.length) {
    return now.source === 'station' && now.playing ? <p className="mt-5 w-full text-[13px] font-medium text-muted-foreground">Live</p> : <span className="mt-4" />;
  }
  const at = mine ?? m.heardFor(now);
  const share = Math.min(1, at / now.length);
  const { canSeek } = now;
  return (
    <div className="mt-5 w-full">
      <div className="group/seek relative grid h-6 items-center">
        <span className="h-1.5 overflow-hidden rounded-full bg-accent">
          <span className="block h-full origin-left rounded-full bg-foreground" style={{ transform: `scaleX(${share})` }} />
        </span>
        {canSeek && (
          <input
            type="range"
            min={0}
            max={Math.floor(now.length)}
            step={5}
            value={Math.floor(at)}
            aria-label="Position"
            aria-valuetext={`${m.duration(at)} of ${m.duration(now.length)}`}
            onChange={(e) => setMine(Number(e.target.value))}
            onPointerUp={() => mine !== null && void act.seek(mine)}
            onKeyUp={() => mine !== null && void act.seek(mine)}
            className="absolute inset-x-0 -inset-y-2.5 m-0 w-full cursor-pointer appearance-none opacity-0"
          />
        )}
        <span aria-hidden className="pointer-events-none absolute inset-x-0 inset-y-1 rounded-full ring-foreground group-has-focus-visible/seek:ring-2" />
      </div>
      <div className="flex justify-between text-[12px] text-muted-foreground tabular-nums">
        <span>{m.duration(at)}</span>
        <span>{m.duration(now.length)}</span>
      </div>
    </div>
  );
}
