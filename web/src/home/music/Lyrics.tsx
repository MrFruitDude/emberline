/** The words of what plays now. Timed ones follow the song. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Note, Unread, Waiting } from '@/components/bits';
import type { Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';
import * as m from '../model';

interface Words {
  state: 'ready' | 'looking' | 'none' | 'failed';
  timed: boolean;
  instrumental: boolean;
  lines: { at: number; text: string }[];
  source: string;
}

/** The line that is sung now. It wakes only when the next one is due, and not at all while the page
 * is hidden or the music pauses. */
function useLine(now: m.Now, starts: number[]) {
  const [line, setLine] = useState(-1);
  useEffect(() => {
    if (!starts.length) return setLine(-1);
    let timer = 0;
    const see = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const at = m.heardFor(now);
      const next = starts.findIndex((s) => s > at + 0.05);
      setLine((next < 0 ? starts.length : next) - 1);
      if (now.playing && next >= 0) timer = window.setTimeout(see, Math.max(60, (starts[next] - at) * 1000));
    };
    see();
    document.addEventListener('visibilitychange', see);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', see);
    };
  }, [now.playing, now.started, now.position, now.length, starts]);
  return line;
}

export function Lyrics({ home }: { home: Home }) {
  const now = m.nowPlaying(home);
  const words = useFetched<Words>('/api/music/lyrics', `${now.title} ${now.about} ${m.val(home, 'music.facts')}`);
  const { data } = words;
  const lines = data?.state === 'ready' ? data.lines : [];
  const starts = useMemo(() => (data?.state === 'ready' && data.timed ? data.lines.map((l) => l.at) : []), [data]);
  const line = useLine(now, starts);
  const here = useRef<HTMLParagraphElement>(null);
  // Somebody who reads ahead is left alone for a while.
  const touched = useRef(0);
  useEffect(() => {
    if (Date.now() - touched.current < 6000) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    here.current?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  }, [line]);

  if (!data) return <Unread of={words} />;
  if (data.state === 'looking') return <Waiting />;
  if (data.state === 'failed') return <Note>The lyrics could not be fetched. They are looked for again when you come back.</Note>;
  if (data.instrumental) return <Note>This one has no words.</Note>;
  if (data.state === 'none' || !lines.length) return <Note>Nobody has written down the words of this one.</Note>;
  const touch = () => (touched.current = Date.now());
  return (
    <div className="py-2 text-left" onWheel={touch} onTouchMove={touch}>
      {lines.map((l, i) => (
        <p
          key={i}
          ref={i === line ? here : undefined}
          aria-current={i === line || undefined}
          className={cn(
            'py-1.5 text-[20px] leading-7 font-semibold tracking-[-0.02em] text-balance transition-colors duration-300 [overflow-wrap:anywhere]',
            data.timed && i !== line && 'text-muted-foreground/60'
          )}
        >
          {l.text || (data.timed ? '\u2026' : '\u00A0')}
        </p>
      ))}
      <p className="pt-6 text-[13px] text-muted-foreground">Lyrics from {data.source}</p>
    </div>
  );
}
