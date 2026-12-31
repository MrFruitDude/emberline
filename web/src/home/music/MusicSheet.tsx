import { SkipForward } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Button } from '@/components/obsidian/button';
import { SheetFrame } from '@/components/Sheet';
import type { Home } from '@/lib/home';
import { cn } from '@/lib/utils';
import * as act from '../actions';
import * as m from '../model';
import { Library, START, type Where } from './Library';
import { Art } from './Art';
import { PlayButton } from './PlayButton';
import { Playing } from './Playing';
import { Queue } from './Queue';

const TABS = ['Playing', 'Queue', 'Library', 'Rooms'] as const;
type Tab = (typeof TABS)[number];

export default function MusicSheet({ home, rooms, onSignIn }: { home: Home; rooms: ReactNode; onSignIn: () => void }) {
  const now = m.nowPlaying(home);
  const [tab, setTab] = useState<Tab>(now.title ? 'Playing' : 'Library');
  const [where, setWhere] = useState<Where>(START);
  const tabs = useRef<HTMLDivElement>(null);
  const step = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    const next = (TABS.indexOf(tab) + by + TABS.length) % TABS.length;
    setTab(TABS[next]);
    (tabs.current?.children[next] as HTMLElement).focus();
  };
  const bar = (
    <div ref={tabs} role="tablist" aria-label="Music" onKeyDown={step} className="grid grid-cols-4 rounded-[10px] bg-secondary p-[3px]">
      {TABS.map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          id={`tab-${t}`}
          aria-selected={t === tab}
          aria-controls="music-place"
          tabIndex={t === tab ? 0 : -1}
          onClick={() => setTab(t)}
          className={cn(
            'h-11 rounded-lg text-[14px] font-medium text-muted-foreground transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-foreground',
            t === tab && 'bg-card text-foreground shadow-ring dark:bg-accent'
          )}
        >
          {t}
        </button>
      ))}
    </div>
  );
  return (
    <SheetFrame
      title="Music"
      bar={bar}
      // Each place starts at its top.
      viewKey={`${tab} ${where.place} ${where.playlist} ${where.path} ${where.artist} ${where.list} ${where.podcast}`}
      footer={
        tab !== 'Playing' &&
        now.title && (
          <>
            <button type="button" id="mini-player" onClick={() => setTab('Playing')} aria-label={`Show what is playing: ${now.title}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-foreground">
              <Art src={now.art} kind={now.source} className="size-11" />
              <span className="grid min-w-0">
                <span className="truncate text-[15px] leading-5 font-medium">{now.title}</span>
                <span className="truncate text-[13px] leading-[18px] text-muted-foreground">{now.about}</span>
              </span>
            </button>
            <PlayButton now={now} className="size-11 [&_svg]:size-5" />
            <Button variant="ghost" size="icon" className="press -ml-2 size-11" aria-label="Next" disabled={!now.canSkip} onClick={() => void act.control('next')}>
              <SkipForward className="size-5" fill="currentColor" aria-hidden />
            </Button>
          </>
        )
      }
    >
      <div id="music-place" role="tabpanel" aria-labelledby={`tab-${tab}`} className="pt-4">
        {tab === 'Playing' && <Playing home={home} onRooms={() => setTab('Rooms')} onArtist={(artist) => { setWhere({ ...where, artist }); setTab('Library'); }} />}
        {tab === 'Queue' && <Queue home={home} />}
        {tab === 'Library' && <Library home={home} where={where} go={(to) => setWhere((w) => ({ ...w, ...to }))} onSignIn={onSignIn} />}
        {tab === 'Rooms' && rooms}
      </div>
    </SheetFrame>
  );
}
