import { X } from 'lucide-react';
import { Note, Unread } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import { Sortable } from '@/components/Sortable';
import type { Home } from '@/lib/home';
import * as act from '../actions';
import * as m from '../model';
import { Art } from './Art';
import { useQueue } from './Playing';
import { Between } from './Radio';

export function Queue({ home }: { home: Home }) {
  const queue = useQueue(home);
  const { data } = queue;
  const radio = m.radio(home).station !== '';
  const now = m.nowPlaying(home);
  if (!data) return <Unread of={queue} pictures />;
  if (now.source === 'spotify') {
    return (
      <>
        <Note>Spotify leads this music. What comes next shows in the Spotify app.</Note>
        {/* Clips and blends work there too. */}
        <Between home={home} />
      </>
    );
  }
  // Clips come by themselves, so they are no songs to count.
  const songs = data.rows.slice(data.now + 1).filter((r) => r.item.kind !== 'clip').length;
  const next = data.rows.slice(data.now + 1);
  return (
    <>
      <div className="flex min-h-11 items-center justify-between text-[13px] font-medium text-muted-foreground">
        <h3>{songs ? `Next, ${songs} ${songs === 1 ? 'item' : 'items'}` : 'Next'}</h3>
        {next.length > 0 && (
          <Button variant="ghost" className="-mr-3 h-11 text-muted-foreground" onClick={() => void act.changeQueue({ op: 'clear' })}>
            Clear
          </Button>
        )}
      </div>
      {next.length ? (
        <Sortable items={next} nameOf={(r) => r.item.title} onMove={(r, to) => act.changeQueue({ op: 'move', id: r.id, to: data.now + 1 + to })}>
          {({ id, item, radio: added }, _, grip) =>
            item.kind === 'clip' ? (
              <p className="flex min-h-10 items-center gap-3 pl-1 text-[13px] text-muted-foreground">
                <Art src="" kind="clip" className="size-9 bg-transparent" />
                Clip of {item.title}
              </p>
            ) : (
              <div className="flex min-h-[60px] items-center gap-1">
                <button type="button" className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-foreground" aria-label={`Play ${item.title}`} onClick={() => void act.changeQueue({ op: 'go', id })}>
                  <Art src={item.art} kind={item.kind} className="size-11" />
                  <span className="grid min-w-0 gap-0.5">
                    <span className="truncate text-[15px] leading-5 font-medium">{item.title}</span>
                    <span className="truncate text-[13px] leading-[18px] text-muted-foreground">{[item.artists, added && 'from the radio'].filter(Boolean).join(', ')}</span>
                  </span>
                </button>
                <Button variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label={`Remove ${item.title}`} onClick={() => void act.changeQueue({ op: 'remove', id })}>
                  <X aria-hidden />
                </Button>
                {grip}
              </div>
            )
          }
        </Sortable>
      ) : (
        <Note>Nothing comes after this. Add something from the library.</Note>
      )}
      {(radio || data.endless) && <p className="py-4 text-center text-[13px] text-balance text-muted-foreground">More songs join by themselves. {radio ? 'What you add plays before them.' : ''}</p>}
      <Between home={home} />
    </>
  );
}
