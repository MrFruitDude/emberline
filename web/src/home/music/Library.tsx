import { ChevronRight, Folder, Heart, ListMusic, Search, X } from 'lucide-react';
import { useDeferredValue, useEffect, useState } from 'react';
import { Note, Sure, Unread, Waiting } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import type { Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import { cn } from '@/lib/utils';
import * as act from '../actions';
import { CHIP } from '../GroupChips';
import * as m from '../model';
import { Items, type PlaylistRow } from './Items';
import { Artist, Back, BUTTON_ROW, List, Lists, OnePodcast, PlayAll, Podcasts } from './Places';
import { RadioCard } from './Radio';

const PLACES = ['Playlists', 'Songs', 'Favourites', 'Lists', 'Podcasts', 'Stations', 'Recordings', 'Ambient', 'Recent'] as const;
export type Place = (typeof PLACES)[number];

/** Where someone is in the library. The sheet keeps it, so a look at the queue does not lose it. */
export interface Where {
  place: Place;
  text: string;
  playlist: number | null;
  path: string;
  /** What is open: an artist by name, a list that makes itself, or a podcast. */
  artist?: string | null;
  list?: string | null;
  podcast?: string | null;
}
export const START: Where = { place: 'Playlists', text: '', playlist: null, path: '' };

const HINT: Partial<Record<Place, string>> = { Playlists: 'Find a playlist', Songs: 'Find a song or artist', Favourites: 'Find a favourite', Stations: 'Find a station, or paste its TuneIn page' };

export function Library({ home, where, go, onSignIn }: { home: Home; where: Where; go: (to: Partial<Where>) => void; onSignIn: () => void }) {
  const account = m.songStart(home);
  const signedIn = m.libraryAccount(home) === 'ready';
  const matches = m.canMatch(home);
  const artist = (name: string) => go({ artist: name });
  if (where.artist) return <Artist key={where.artist} home={home} name={where.artist} back={() => go({ artist: null })} open={artist} />;
  if (where.list) return <List home={home} id={where.list} back={() => go({ list: null })} open={artist} />;
  if (where.podcast) return <OnePodcast home={home} uri={where.podcast} back={() => go({ podcast: null })} />;
  if (where.playlist !== null) return <Playlist home={home} id={where.playlist} back={() => go({ playlist: null })} onArtist={matches ? artist : undefined} />;
  const { place } = where;
  const left = m.toMatch(home);
  const hint = HINT[place];
  return (
    <>
      {place === 'Playlists' && !where.text && <RadioCard home={home} />}
      <div role="group" aria-label="Library" className="scroll-quiet -mx-6 flex gap-2 overflow-x-auto px-6 py-1">
        {PLACES.filter((p) => matches || (p !== 'Lists' && p !== 'Podcasts')).map((p) => (
          <Button key={p} variant="outline" aria-pressed={p === place} className={CHIP} onClick={() => go({ place: p, text: '', path: '' })}>
            {p}
          </Button>
        ))}
      </div>
      {hint && (
        <label className="relative mt-3 block">
          <Search aria-hidden className="absolute top-3.5 left-3.5 size-5 text-muted-foreground" />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label={hint}
            placeholder={hint}
            maxLength={150}
            value={where.text}
            onChange={(e) => go({ text: e.target.value })}
            className="h-12 w-full rounded-xl bg-secondary pr-12 pl-11 text-[16px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-foreground"
          />
          {where.text && (
            <Button variant="ghost" size="icon" className="absolute top-0.5 right-0.5 size-11 text-muted-foreground" aria-label="Clear the search" onClick={() => go({ text: '' })}>
              <X aria-hidden />
            </Button>
          )}
        </label>
      )}
      {left > 0 && (place === 'Songs' || place === 'Playlists') && (
        <p className="mt-3 rounded-xl bg-[var(--bg-quinary)] px-4 py-3 text-[13px] leading-[18px] text-muted-foreground">
          Emberline still looks for {left} {left === 1 ? 'song' : 'songs'} from Apple Music in Spotify. They play as soon as they are found.
        </p>
      )}
      <div className="mt-3">
        {place === 'Lists' && <Lists home={home} open={(list) => go({ list })} />}
        {place === 'Podcasts' && <Podcasts home={home} open={(podcast) => go({ podcast })} />}
        {place === 'Playlists' && <Playlists home={home} text={where.text} open={(playlist) => go({ playlist })} />}
        {place === 'Songs' && <Found home={home} query="kind=track" text={where.text} account={account} onSignIn={onSignIn} onArtist={matches ? artist : undefined} elsewhere={signedIn ? 'spotify' : undefined} spotify />}
        {place === 'Favourites' && <Found home={home} query="favourites=1" text={where.text} account={account} onSignIn={onSignIn} onArtist={matches ? artist : undefined} spotify />}
        {place === 'Stations' && <Found home={home} query="kind=station" text={where.text} account={account} onSignIn={onSignIn} elsewhere="stations" />}
        {place === 'Recordings' && <Browse place="recordings" path={where.path} go={go} account={account} />}
        {place === 'Ambient' && <Browse place="ambient" path={where.path} go={go} account={account} />}
        {place === 'Recent' && <Recent home={home} account={account} />}
      </div>
    </>
  );
}

/** Tells once, above the songs, why most of them open in another app. */
function SpotifyNote({ account, onSignIn }: { account: m.LibraryAccount; onSignIn: () => void }) {
  if (account === 'ready') return null;
  return (
    <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-quinary)] px-4 py-3 text-[13px] leading-[18px]">
      <span>
        {account === 'none'
          ? 'For now, songs from Spotify start in the Spotify app. Choose Emberline there as the speaker.'
          : 'Sign in once more to start songs from Spotify here.'}
      </span>
      {account !== 'none' && (
        <Button variant="outline" className="press h-11 rounded-full px-4" onClick={onSignIn}>
          Sign in
        </Button>
      )}
    </div>
  );
}

interface Answer {
  items: m.MusicItem[];
  folders: string[];
  problem: string;
}

function Found({
  home,
  query,
  text,
  account,
  elsewhere,
  spotify,
  onSignIn,
  onArtist,
}: {
  home: Home;
  query: string;
  text: string;
  account: m.LibraryAccount;
  elsewhere?: 'stations' | 'spotify';
  spotify?: boolean;
  onSignIn: () => void;
  onArtist?: (name: string) => void;
}) {
  const words = useDeferredValue(text.trim());
  const mine = useFetched<Answer>(`/api/music/library?${query}&text=${encodeURIComponent(words)}`, m.val(home, 'music.library'));
  const { data } = mine;
  const [asked, setAsked] = useState<{ look: number; words: string } | null>(null);
  const ready = asked && m.val(home, 'music.found') === asked.look;
  const away = useFetched<Answer>(ready ? `/api/music/found/${asked.look}` : null);
  // The answer of an earlier search is not one for this.
  const far = ready ? away.data : null;
  useEffect(() => setAsked(null), [words]);
  const address = elsewhere === 'stations' && /^https?:\/\/\S+$/i.test(words) && !/^https?:\/\/([\w-]+\.)*tunein\.com\//i.test(words);
  if (!data) return <Unread of={mine} pictures />;
  return (
    <>
      {spotify && data.items.some((i) => m.blocked(i, account) === 'spotify') && <SpotifyNote account={account} onSignIn={onSignIn} />}
      {data.items.length > 0 ? (
        <Items items={data.items} account={account} shelf="in" onArtist={onArtist} />
      ) : (
        !words && <Note>{query.startsWith('fav') ? 'No favourites yet. Touch the three dots beside a song to make it one.' : 'Nothing here yet.'}</Note>
      )}
      {words && data.items.length === 0 && !asked && <p className="py-6 text-center text-[14px] text-muted-foreground">Not in your library.</p>}
      {data.items.length === 500 && <p className="py-4 text-center text-[13px] text-muted-foreground">These are the first 500. Search to find more.</p>}
      {elsewhere && words && !asked && (
        <Button
          variant="outline"
          className="press mt-3 h-12 w-full rounded-full text-[15px]"
          onClick={async () => {
            if (address) return void act.play({ address: words });
            const look = await act.look(elsewhere, words);
            if (look !== null) setAsked({ look, words });
          }}
        >
          <span className="truncate">{address ? 'Play this address' : elsewhere === 'stations' ? `Search all radio stations for “${words}”` : `Search Spotify for “${words}”`}</span>
        </Button>
      )}
      {asked && (
        <section className="mt-4">
          <h3 className="mb-1 text-[13px] font-medium text-muted-foreground">{elsewhere === 'stations' ? 'All radio stations' : 'Spotify'}</h3>
          {far ? (
            <>
              {far.problem && <p className="py-3 text-[14px] text-status-down">{far.problem}</p>}
              {far.items.length ? <Items items={far.items} account={account} shelf="out" onArtist={onArtist} /> : !far.problem && <Note>Nothing was found.</Note>}
            </>
          ) : ready ? (
            <Unread of={away} pictures />
          ) : (
            <Waiting pictures />
          )}
        </section>
      )}
    </>
  );
}

function Playlists({ home, text, open }: { home: Home; text: string; open: (id: number) => void }) {
  const lists = useFetched<{ playlists: PlaylistRow[] }>('/api/music/playlists', m.val(home, 'music.library'));
  const { data } = lists;
  const words = useDeferredValue(text.trim().toLowerCase());
  if (!data) return <Unread of={lists} pictures />;
  const start = m.songStart(home);
  const matches = m.canMatch(home);
  const all = m.inOrder(
    data.playlists.filter((p) => p.name.toLowerCase().includes(words)),
    start,
    matches
  );
  if (!all.length) return <Note>{words ? 'No playlist has that name.' : 'No playlists yet. Touch the three dots beside a song to make one.'}</Note>;
  return (
    <ul>
      {all.map((p) => (
        <li key={p.id} data-from={p.from} className="border-t border-border [contain-intrinsic-size:auto_61px] [content-visibility:auto] first:border-t-0">
          <button type="button" className={BUTTON_ROW} onClick={() => open(p.id)}>
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
              <ListMusic className="size-[18px]" strokeWidth={1.7} aria-hidden />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className={cn('truncate text-[15px] leading-5 font-medium', !m.canPlayList(p.from, start, matches) && 'text-muted-foreground')}>{p.name}</span>
              <span className="text-[13px] leading-[18px] text-muted-foreground">
                {p.from === 'apple' && !(matches && p.items) ? 'From Apple Music' : p.items ? `${p.items} ${p.items === 1 ? 'song' : 'songs'}` : p.from === 'spotify' ? 'From Spotify' : 'Empty'}
              </span>
            </span>
            {p.favourite && <Heart className="size-4 shrink-0 text-muted-foreground" fill="currentColor" aria-label="Favourite" />}
            <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

interface PlaylistAnswer {
  id: number;
  name: string;
  favourite: boolean;
  spotify: boolean;
  from: m.PlaylistHome;
  items: m.MusicItem[];
}

function Playlist({ home, id, back, onArtist }: { home: Home; id: number; back: () => void; onArtist?: (name: string) => void }) {
  const account = m.songStart(home);
  const list = useFetched<PlaylistAnswer>(`/api/music/playlist/${id}`, m.val(home, 'music.library'));
  const { data } = list;
  const [name, setName] = useState<string | null>(null);
  const can = data?.items.filter((i) => !m.blocked(i, account)) ?? [];
  const apple = data?.from === 'apple' && !can.length;
  const only = data && !apple && data.items.length > 0 && !can.length;
  return (
    <>
      <Back to="Playlists" onClick={back} />
      {!data ? (
        <Unread of={list} pictures />
      ) : (
        <>
          <div className="mt-2 mb-4 flex items-start justify-between gap-3">
            {name === null ? (
              <h3 className="text-[24px] leading-7 font-semibold tracking-[-0.025em] text-balance [overflow-wrap:anywhere]">{data.name}</h3>
            ) : (
              <form
                className="flex min-w-0 flex-1 gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await act.changePlaylist({ id, name: name.trim() })) setName(null);
                }}
              >
                <input autoFocus aria-label="Name of the playlist" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="h-11 min-w-0 flex-1 rounded-xl bg-secondary px-4 text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-foreground" />
                <Button variant="outline" className="h-11 rounded-full px-5" disabled={!name.trim()}>
                  Save
                </Button>
              </form>
            )}
            <Button variant="ghost" size="icon" className="press -mt-2 size-11" aria-label="Favourite playlist" aria-pressed={data.favourite} onClick={() => void act.love({ playlist: id }, !data.favourite)}>
              <Heart className="size-5" fill={data.favourite ? 'currentColor' : 'none'} aria-hidden />
            </Button>
          </div>
          {can.length > 0 && (
            <>
              <PlayAll onClick={() => void act.play({ uris: can.map((i) => i.uri) })}>Play{can.length < data.items.length ? ` the ${can.length} that can play here` : ''}</PlayAll>
              <Button variant="outline" className="press -mt-1 mb-3 h-11 w-full rounded-full text-[14px]" onClick={() => void act.play({ uris: can.map((i) => i.uri) }, 'last')}>
                Add to queue
              </Button>
            </>
          )}
          {apple && (
            <p className="mb-3 rounded-xl bg-[var(--bg-quinary)] px-4 py-3 text-[14px] leading-5">{m.canMatch(home) ? 'This playlist is from Apple Music. None of its songs was found in Spotify yet.' : 'This playlist is from Apple Music. Emberline cannot play Apple Music yet.'}</p>
          )}
          {only && (
            <p className="mb-3 rounded-xl bg-[var(--bg-quinary)] px-4 py-3 text-[13px] leading-[18px]">
              {data.items.every((i) => i.uri.startsWith('apple:'))
                ? 'These songs are only on Apple Music and cannot play here.'
                : 'For now, start this playlist in the Spotify app. Choose Emberline there as the speaker.'}
            </p>
          )}
          {data.items.length ? (
            <Items items={data.items} account={account} onArtist={onArtist} playlist={data.spotify ? undefined : { id, uris: data.items.map((i) => i.uri) }} />
          ) : (
            !apple && <Songless home={home} id={id} from={data.from} />
          )}
          {!data.spotify && (
            <div className="mt-5 flex justify-between border-t border-border pt-2">
              <Button variant="ghost" className="-ml-3 h-11 px-3" onClick={() => setName(name === null ? data.name : null)}>
                {name === null ? 'Rename' : 'Keep the name'}
              </Button>
              <Sure className="-mr-3" text="Remove playlist" sure={`Yes, remove ${data.name}`} onSure={async () => (await act.changePlaylist({ id, remove: true })) && back()} />
            </div>
          )}
        </>
      )}
    </>
  );
}

/** A playlist of which no song is known here. */
function Songless({ home, id, from }: { home: Home; id: number; from: m.PlaylistHome }) {
  if (from === '') return <Note>This playlist is empty.</Note>;
  if (m.songStart(home) !== 'ready') return <Note>Its songs are not here. For now, start this playlist in the Spotify app.</Note>;
  if (!m.songsHidden(home)) return <Note>Its songs are on their way from Spotify.</Note>;
  return (
    <div className="grid gap-5 py-8">
      <p className="mx-auto max-w-[32ch] text-center text-[14px] leading-5 text-balance text-muted-foreground">
        Spotify does not show the songs of this playlist. It can still be played as a whole.
      </p>
      <PlayAll onClick={() => void act.playList(id)}>Play</PlayAll>
    </div>
  );
}

function Browse({ place, path, go, account }: { place: 'recordings' | 'ambient'; path: string; go: (to: Partial<Where>) => void; account: m.LibraryAccount }) {
  const answer = useFetched<Answer>(`/api/music/browse?place=${place}&path=${encodeURIComponent(path)}`);
  const { data } = answer;
  const last = (p: string) => p.split('/').at(-1) as string;
  return (
    <>
      {path && (
        <Back to={last(path)} onClick={() => go({ path: path.split('/').slice(0, -1).join('/') })} />
      )}
      {!data ? (
        <Unread of={answer} pictures />
      ) : (
        <>
          <ul>
            {data.folders.map((f) => (
              <li key={f} className="border-b border-border">
                <button type="button" className={BUTTON_ROW} onClick={() => go({ path: f })}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                    <Folder className="size-[18px]" strokeWidth={1.7} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{last(f)}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {data.items.length > 0 && <Items items={data.items} account={account} />}
          {!data.items.length && !data.folders.length && (
            <Note>{path ? 'This folder is empty.' : place === 'recordings' ? 'No recordings. Name their folder in music.json, next to Emberline’s other settings.' : 'No sounds here.'}</Note>
          )}
        </>
      )}
    </>
  );
}

function Recent({ home, account }: { home: Home; account: m.LibraryAccount }) {
  const heard = useFetched<{ plays: { at: number; item: m.MusicItem }[] }>('/api/music/history', m.val(home, 'music.title'));
  const { data } = heard;
  if (!data) return <Unread of={heard} pictures />;
  // What was heard several times shows once, where it was heard last.
  const items = data.plays.map((p) => p.item).filter((i, at, all) => all.findIndex((o) => o.uri === i.uri) === at);
  return items.length ? <Items items={items} account={account} /> : <Note>Nothing was played here yet.</Note>;
}
