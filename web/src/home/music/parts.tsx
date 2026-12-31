import { ExternalLink, Heart, ListEnd, ListPlus, ListStart, MoreHorizontal, Trash2, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/obsidian/button';
import { Skeleton } from '@/components/obsidian/skeleton';
import { useFetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';
import * as act from '../actions';
import * as m from '../model';
import { Art } from './Art';

export const Note = ({ children }: { children: ReactNode }) => (
  <p className="mx-auto max-w-[34ch] py-12 text-center text-[14px] leading-5 text-balance text-muted-foreground">{children}</p>
);
export const GONE = 'This could not be read. Close the card and open it again.';
export const Waiting = () => (
  <div aria-hidden className="grid gap-4 py-2">
    {[62, 44, 70, 52].map((w) => (
      <div key={w} className="flex items-center gap-3">
        <Skeleton className="size-11 rounded-lg" />
        <Skeleton className="h-4" style={{ width: `${w}%` }} />
      </div>
    ))}
  </div>
);

const REASON = {
  apple: 'Apple Music only, cannot play',
  spotify: 'Starts in the Spotify app',
};
const about = (i: m.MusicItem) => i.artists || (i.kind === 'track' ? i.album : '');

const ROW_BUTTON = 'flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-foreground';

/** Songs, stations and sounds. Touching one plays it, and the rest of the list after it. */
export function Items({
  items,
  account,
  playlist,
}: {
  items: m.MusicItem[];
  account: m.LibraryAccount;
  /** The playlist they are in, when it can be changed here. */
  playlist?: { id: number; uris: string[] };
}) {
  const [open, setOpen] = useState<number | null>(null);
  const can = items.filter((i) => !m.blocked(i.uri, account));
  // A station has no end, so what follows it would never be heard.
  const start = (i: m.MusicItem) =>
    act.play(i.kind === 'track' || i.kind === 'recording' ? { uris: can.map((c) => c.uri), first: can.indexOf(i) } : { uris: [i.uri] });
  return (
    <ul>
      {items.map((i, at) => {
        const why = m.blocked(i.uri, account);
        const link = why === 'spotify' ? m.spotifyLink(i.uri) : null;
        const body = (
          <>
            <Art src={i.art} kind={i.kind} className={cn('size-11', why && 'opacity-50')} />
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className={cn('truncate text-[15px] leading-5 font-medium', why === 'apple' && 'text-muted-foreground')}>{i.title}</span>
              <span className="truncate text-[13px] leading-[18px] text-muted-foreground">
                {why === 'apple' ? REASON.apple : [about(i), why && REASON[why]].filter(Boolean).join('. ')}
              </span>
            </span>
            {link && <ExternalLink aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
          </>
        );
        return (
          <li key={`${at} ${i.uri}`} className="border-t border-border [contain-intrinsic-size:auto_61px] [content-visibility:auto] first:border-t-0" data-blocked={why ?? undefined}>
            <div className="flex items-center gap-1">
              {!why ? (
                <button type="button" className={ROW_BUTTON} aria-label={`Play ${i.title}${about(i) ? ` by ${about(i)}` : ''}`} onClick={() => void start(i)}>
                  {body}
                </button>
              ) : link ? (
                <a className={ROW_BUTTON} href={link} target="_blank" rel="noreferrer" aria-label={`Open ${i.title} in the Spotify app`}>
                  {body}
                </a>
              ) : (
                <div className={ROW_BUTTON}>{body}</div>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="-mr-2 size-11 text-muted-foreground aria-expanded:bg-secondary aria-expanded:text-foreground"
                aria-label={`More for ${i.title}`}
                aria-expanded={open === at}
                onClick={() => setOpen(open === at ? null : at)}
              >
                <MoreHorizontal aria-hidden />
              </Button>
            </div>
            {open === at && <More item={i} can={!why} playlist={playlist} at={at} done={() => setOpen(null)} />}
          </li>
        );
      })}
    </ul>
  );
}

function More({ item, can, playlist, at, done }: { item: m.MusicItem; can: boolean; playlist?: { id: number; uris: string[] }; at: number; done: () => void }) {
  const [adding, setAdding] = useState(false);
  const run = (job: Promise<unknown>) => void job.then(done);
  return (
    <div className="pb-3 pl-14">
      <div className="-ml-3 flex flex-wrap gap-x-1">
        {can && (
          <>
            <Do icon={ListStart} text="Play next" onClick={() => run(act.play({ uris: [item.uri] }, 'next'))} />
            <Do icon={ListEnd} text="Add to queue" onClick={() => run(act.play({ uris: [item.uri] }, 'last'))} />
          </>
        )}
        <Do icon={Heart} on={item.favourite} text={item.favourite ? 'Not a favourite' : 'Favourite'} onClick={() => run(act.love({ uri: item.uri }, !item.favourite))} />
        <Do icon={ListPlus} text="Add to playlist" onClick={() => setAdding(!adding)} expanded={adding} />
        {playlist ? (
          <Do icon={Trash2} text="Take out" onClick={() => run(act.changePlaylist({ id: playlist.id, uris: playlist.uris.filter((_, i) => i !== at) }))} />
        ) : null}
      </div>
      {adding && <Lists uri={item.uri} done={done} />}
    </div>
  );
}

function Do({ icon: Icon, text, onClick, on, expanded }: { icon: LucideIcon; text: string; onClick: () => void; on?: boolean; expanded?: boolean }) {
  return (
    <Button variant="ghost" className="h-11 px-3 text-[14px]" aria-expanded={expanded} onClick={onClick}>
      <Icon aria-hidden fill={on ? 'currentColor' : 'none'} />
      {text}
    </Button>
  );
}

export interface PlaylistRow {
  id: number;
  name: string;
  favourite: boolean;
  items: number;
  /** It is changed where it lives, not here. */
  spotify: boolean;
  from: m.PlaylistHome;
}

/** Puts a song into a playlist made here, or into a new one. */
function Lists({ uri, done }: { uri: string; done: () => void }) {
  const { data } = useFetched<{ playlists: PlaylistRow[] }>('/api/music/playlists');
  const [name, setName] = useState('');
  const own = data?.playlists.filter((p) => !p.spotify) ?? [];
  return (
    <div className="mt-1 rounded-xl bg-secondary p-1.5">
      <ul className="max-h-48 overflow-y-auto">
        {own.map((p) => (
          <li key={p.id}>
            <Button
              variant="ghost"
              className="h-11 w-full justify-start px-3 text-[15px] hover:bg-accent"
              onClick={() => void act.changePlaylist({ id: p.id, add: [uri] }).then(done)}
            >
              <span className="truncate">{p.name}</span>
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) void act.changePlaylist({ name: name.trim(), uris: [uri] }).then((ok) => ok && done());
        }}
      >
        <input
          aria-label="Name of a new playlist"
          placeholder="New playlist"
          autoComplete="off"
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-lg bg-card px-3 text-[16px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-foreground"
        />
        <Button variant="outline" className="h-11 px-4 text-[14px]" disabled={!name.trim()}>
          Make
        </Button>
      </form>
    </div>
  );
}
