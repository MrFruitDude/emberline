/** Songs, stations, sounds and episodes in a list, and what can be done with each. */
import { Bookmark, Check, ExternalLink, Heart, ListEnd, ListPlus, ListStart, MoreHorizontal, RotateCcw, Search, Trash2, User, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Waiting } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import { Sortable } from '@/components/Sortable';
import { say, useHome } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';
import * as act from '../actions';
import * as m from '../model';
import { Art } from './Art';

const about = (i: m.MusicItem) => i.artists || (i.kind === 'track' ? i.album : '');

/** One line under the title: who made it, or why it cannot play. */
function under(i: m.MusicItem, why: ReturnType<typeof m.blocked>) {
  if (i.kind === 'episode') {
    const e = i as m.Episode;
    const left = e.done ? 'Heard' : e.resume ? `${m.duration(Math.max(0, e.seconds - e.resume))} left` : e.seconds ? m.duration(e.seconds) : '';
    return [e.date && m.dayName(`${e.date}T12:00`), left].filter(Boolean).join(', ');
  }
  if (why === 'apple') return i.note || 'Apple Music only, cannot play';
  return [about(i), why === 'spotify' && 'Starts in the Spotify app'].filter(Boolean).join('. ');
}

const ROW_BUTTON = 'flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-foreground';

export function Items({
  items,
  account,
  playlist,
  onArtist,
  onPlay,
  shelf,
  alone,
}: {
  items: m.MusicItem[];
  account: m.LibraryAccount;
  /** The playlist they are in, when it can be changed here. */
  playlist?: { id: number; uris: string[] };
  /** Opens the page of an artist. */
  onArtist?: (name: string) => void;
  /** Plays the list from here, for a list that knows more than its items. */
  onPlay?: (item: m.MusicItem, at: number) => void;
  /** Whether these are in the library already, where that is known. */
  shelf?: 'in' | 'out';
  /** Touching one plays only that one, as with episodes. */
  alone?: boolean;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const can = items.filter((i) => !m.blocked(i, account));
  // A station has no end, so what follows it would never be heard.
  const start = (i: m.MusicItem, at: number) => {
    if (onPlay) return onPlay(i, at);
    void act.play(!alone && (i.kind === 'track' || i.kind === 'recording') ? { uris: can.map((c) => c.uri), first: can.indexOf(i) } : { uris: [i.uri] });
  };
  const row = (i: m.MusicItem, at: number, grip?: ReactNode) => {
    const why = m.blocked(i, account);
    const link = why === 'spotify' ? m.spotifyLink(i.uri) : null;
    const part = i.kind === 'episode' && i.seconds && i.resume && !i.done ? i.resume / i.seconds : 0;
    const body = (
      <>
        <Art src={i.art} kind={i.kind} className={cn('size-11', (why || i.done) && 'opacity-50')} />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className={cn('text-[15px] leading-5 font-medium', i.kind === 'episode' ? 'line-clamp-2' : 'truncate', (why === 'apple' || i.done) && 'text-muted-foreground')}>{i.title}</span>
          <span className="truncate text-[13px] leading-[18px] text-muted-foreground tabular-nums">{under(i, why)}</span>
          {part > 0 && (
            <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-accent">
              <span className="block h-full origin-left rounded-full bg-foreground" style={{ transform: `scaleX(${part})` }} />
            </span>
          )}
        </span>
        {link && <ExternalLink aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
      </>
    );
    return (
      <div data-blocked={why ?? undefined}>
        <div className="flex items-center gap-1">
          {!why ? (
            <button type="button" className={ROW_BUTTON} aria-label={`Play ${i.title}${about(i) ? ` by ${about(i)}` : ''}`} onClick={() => start(i, at)}>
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
            className={cn('size-11 text-muted-foreground aria-expanded:bg-secondary aria-expanded:text-foreground', !grip && '-mr-2')}
            aria-label={`More for ${i.title}`}
            aria-expanded={open === at}
            onClick={() => setOpen(open === at ? null : at)}
          >
            <MoreHorizontal aria-hidden />
          </Button>
          {grip}
        </div>
        {open === at && <More item={i} can={!why} playlist={playlist} at={at} shelf={shelf} onArtist={onArtist} done={() => setOpen(null)} />}
      </div>
    );
  };
  const line = 'border-t border-border [contain-intrinsic-size:auto_61px] [content-visibility:auto] first:border-t-0';
  if (playlist && items.length > 1) {
    // The same song may be in a playlist twice, so a row is known by its place.
    return (
      <Rows items={items} className="[&>li]:border-t [&>li]:border-border [&>li:first-child]:border-t-0" onOrder={(uris) => act.changePlaylist({ id: playlist.id, uris })}>
        {row}
      </Rows>
    );
  }
  return (
    <ul>
      {items.map((i, at) => (
        <li key={`${at} ${i.uri}`} className={line}>
          {row(i, at)}
        </li>
      ))}
    </ul>
  );
}

function Rows({ items, className, onOrder, children }: { items: m.MusicItem[]; className: string; onOrder: (uris: string[]) => Promise<boolean>; children: (i: m.MusicItem, at: number, grip: ReactNode) => ReactNode }) {
  const [rows, setRows] = useState(() => items.map((item, id) => ({ id, item })));
  useEffect(() => setRows(items.map((item, id) => ({ id, item }))), [items]);
  return (
    <Sortable items={rows} nameOf={(r) => r.item.title} className={className} onMove={(_, __, order) => onOrder(order.map((r) => r.item.uri))}>
      {(r, at, grip) => children(r.item, at, grip)}
    </Sortable>
  );
}

function More({
  item,
  can,
  playlist,
  at,
  shelf,
  onArtist,
  done,
}: {
  item: m.MusicItem;
  can: boolean;
  playlist?: { id: number; uris: string[] };
  at: number;
  shelf?: 'in' | 'out';
  onArtist?: (name: string) => void;
  done: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [matching, setMatching] = useState(false);
  const run = (job: Promise<unknown>) => void job.then(done);
  const settles = item.uri.startsWith('apple:') && item.note !== undefined;
  return (
    <div className="pb-3 pl-14">
      {item.kind === 'episode' && (item as m.Episode).about && <p className="mb-1 line-clamp-6 text-[13px] leading-[18px] text-muted-foreground">{(item as m.Episode).about}</p>}
      <div className="-ml-3 flex flex-wrap gap-x-1">
        {can && (
          <>
            <Do icon={ListStart} text="Play next" onClick={() => run(act.play({ uris: [item.uri] }, 'next'))} />
            <Do icon={ListEnd} text="Add to queue" onClick={() => run(act.play({ uris: [item.uri] }, 'last'))} />
          </>
        )}
        {item.kind === 'episode' && <Do icon={item.done ? RotateCcw : Check} text={item.done ? 'Not heard yet' : 'Mark as heard'} onClick={() => run(act.heard(item.uri, !item.done))} />}
        {onArtist && item.kind === 'track' && m.artistsOf(item).map((name) => <Do key={name} icon={User} text={name} onClick={() => onArtist(name)} />)}
        <Do icon={Heart} on={item.favourite} text={item.favourite ? 'Not a favourite' : 'Favourite'} onClick={() => run(act.love({ uri: item.uri }, !item.favourite))} />
        <Do icon={ListPlus} text="Add to playlist" onClick={() => setAdding(!adding)} expanded={adding} />
        {shelf && <Do icon={Bookmark} on={shelf === 'in'} text={shelf === 'in' ? 'Take out of library' : 'Add to library'} onClick={() => run(act.keep(item.uri, shelf === 'out'))} />}
        {settles && <Do icon={Search} text={can ? 'Wrong song?' : 'Find it in Spotify'} onClick={() => setMatching(!matching)} expanded={matching} />}
        {playlist ? <Do icon={Trash2} text="Take out" onClick={() => run(act.changePlaylist({ id: playlist.id, uris: playlist.uris.filter((_, i) => i !== at) }))} /> : null}
      </div>
      {adding && <AddTo uri={item.uri} done={done} />}
      {matching && <Match item={item} done={done} />}
    </div>
  );
}

function Do({ icon: Icon, text, onClick, on, expanded }: { icon: LucideIcon; text: string; onClick: () => void; on?: boolean; expanded?: boolean }) {
  return (
    <Button variant="ghost" className="h-11 max-w-full px-3 text-[14px]" aria-expanded={expanded} onClick={onClick}>
      <Icon aria-hidden fill={on ? 'currentColor' : 'none'} />
      <span className="truncate">{text}</span>
    </Button>
  );
}

/** Lets a person say which song in Spotify is the same as this one of another service. */
function Match({ item, done }: { item: m.MusicItem; done: () => void }) {
  const home = useHome();
  const [look, setLook] = useState<number | null>(null);
  useEffect(() => {
    void act.look('spotify', `${item.title} ${item.artists}`.slice(0, 150)).then(setLook);
  }, [item.title, item.artists]);
  const ready = look !== null && m.val(home, 'music.found') === look;
  const found = useFetched<{ items: m.MusicItem[]; problem: string }>(ready ? `/api/music/found/${look}` : null);
  return (
    <div className="mt-1 rounded-xl bg-secondary p-1.5">
      <p className="px-3 pt-2 pb-1 text-[13px] leading-[18px] text-muted-foreground">Choose the song that is the same.</p>
      {!found.data ? (
        <div className="px-3">
          <Waiting />
        </div>
      ) : found.data.items.length ? (
        <ul className="max-h-64 overflow-y-auto">
          {found.data.items.map((f) => (
            <li key={f.uri}>
              <button
                type="button"
                className="grid min-h-12 w-full rounded-lg px-3 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-foreground"
                onClick={() => void act.match(item.uri, f.uri).then((ok) => ok && done())}
              >
                <span className="truncate text-[15px] leading-5">{f.title}</span>
                <span className="truncate text-[13px] leading-[18px] text-muted-foreground tabular-nums">
                  {[f.artists, f.album, m.duration(f.seconds)].filter(Boolean).join(', ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-3 py-3 text-[14px]">{found.data.problem || 'Spotify has nothing like it.'}</p>
      )}
      <Button
        variant="ghost"
        className="h-11 px-3 text-[14px] hover:bg-accent"
        onClick={() =>
          void act.match(item.uri).then((ok) => {
            if (!ok) return;
            say('Emberline looks for it once more');
            done();
          })
        }
      >
        Let Emberline look again
      </Button>
    </div>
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
function AddTo({ uri, done }: { uri: string; done: () => void }) {
  const { data } = useFetched<{ playlists: PlaylistRow[] }>('/api/music/playlists');
  const [name, setName] = useState('');
  const own = data?.playlists.filter((p) => !p.spotify) ?? [];
  return (
    <div className="mt-1 rounded-xl bg-secondary p-1.5">
      <ul className="max-h-48 overflow-y-auto">
        {own.map((p) => (
          <li key={p.id}>
            <Button variant="ghost" className="h-11 w-full justify-start px-3 text-[15px] hover:bg-accent" onClick={() => void act.changePlaylist({ id: p.id, add: [uri] }).then(done)}>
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
