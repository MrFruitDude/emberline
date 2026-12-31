/** The places of the library that open into one thing: an artist, a list that makes itself, a podcast. */
import { ChevronLeft, ChevronRight, ExternalLink, Infinity as Endless, ListMusic, Play, Podcast } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { LABEL, Note, Unread, Waiting } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import type { Home } from '@/lib/home';
import { useFetched } from '@/lib/useFetched';
import * as act from '../actions';
import * as m from '../model';
import { Art } from './Art';
import { Items } from './Items';

export const BUTTON_ROW = 'flex min-h-[60px] w-full items-center gap-3 rounded-lg py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-foreground';
const TITLE = 'text-[24px] leading-7 font-semibold tracking-[-0.025em] text-balance [overflow-wrap:anywhere]';

export const Back = ({ to, onClick }: { to: string; onClick: () => void }) => (
  <Button variant="ghost" className="-ml-3 h-11 max-w-full px-3 text-[15px]" onClick={onClick}>
    <ChevronLeft aria-hidden />
    <span className="truncate">{to}</span>
  </Button>
);

export const PlayAll = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <Button className="press mb-4 h-12 w-full rounded-full text-[16px]" onClick={onClick}>
    <Play fill="currentColor" strokeWidth={0} aria-hidden />
    {children}
  </Button>
);

// ---- an artist

interface ArtistAnswer {
  state: 'ready' | 'looking' | 'none' | 'failed';
  name: string;
  about: string;
  about_link: string;
  picture: string;
  albums: { title: string; year: number | string; kind: string; art: string }[];
  songs: m.MusicItem[];
  source: string;
}

export function Artist({ home, name, back, open }: { home: Home; name: string; back: () => void; open: (artist: string) => void }) {
  const artist = useFetched<ArtistAnswer>(`/api/music/artist?name=${encodeURIComponent(name)}`, m.val(home, 'music.facts'));
  const [all, setAll] = useState(false);
  const { data } = artist;
  const account = m.songStart(home);
  return (
    <>
      <Back to="Back" onClick={back} />
      <div className="mt-2 mb-5 flex items-center gap-4">
        <Art src={data?.picture ?? ''} kind="track" className="size-24 rounded-full" />
        <h3 className={TITLE}>{data?.name || name}</h3>
      </div>
      {!data ? (
        <Unread of={artist} pictures />
      ) : (
        <>
          {data.about && (
            <p className="mb-5 text-[14px] leading-5 text-muted-foreground">
              {data.about}{' '}
              {data.about_link && (
                <a href={data.about_link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-foreground">
                  Wikipedia
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              )}
            </p>
          )}
          {data.songs.length > 0 && (
            <section className="mb-6">
              <h4 className={LABEL}>In your library</h4>
              <Items items={data.songs} account={account} onArtist={open} shelf="in" />
            </section>
          )}
          {data.state === 'looking' && <Waiting pictures />}
          {data.albums.length > 0 && (
            <section>
              <h4 className={LABEL}>Albums and singles</h4>
              <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">
                {data.albums.slice(0, all ? undefined : 6).map((a, i) => (
                  <li key={i} className="min-w-0">
                    <Art src={a.art} kind="track" className="aspect-square w-full rounded-xl" />
                    <p className="mt-2 text-[14px] leading-[18px] font-medium [overflow-wrap:anywhere]">{a.title}</p>
                    <p className="text-[13px] leading-[18px] text-muted-foreground">{[a.year, { single: 'Single', ep: 'EP' }[a.kind]].filter(Boolean).join(', ')}</p>
                  </li>
                ))}
              </ul>
              {!all && data.albums.length > 6 && (
                <Button variant="outline" className="press mt-5 h-11 w-full rounded-full text-[14px]" onClick={() => setAll(true)}>
                  Show all {data.albums.length}
                </Button>
              )}
            </section>
          )}
          {data.state === 'failed' && <Note>More about this artist could not be fetched now.</Note>}
          {data.state !== 'looking' && !data.albums.length && !data.songs.length && <Note>Nothing is known about this artist.</Note>}
        </>
      )}
    </>
  );
}

// ---- lists that make themselves

interface ListRow {
  id: string;
  name: string;
  about: string;
  items: number;
  endless: boolean;
}

export function Lists({ home, open }: { home: Home; open: (id: string) => void }) {
  const lists = useFetched<{ lists: ListRow[] }>('/api/music/lists', m.val(home, 'music.library'));
  if (!lists.data) return <Unread of={lists} pictures />;
  const some = lists.data.lists.filter((l) => l.items > 0);
  if (!some.length) return <Note>These fill up as you listen and as your library grows.</Note>;
  return (
    <ul>
      {some.map((l) => (
        <li key={l.id} className="border-t border-border first:border-t-0">
          <button type="button" className={BUTTON_ROW} onClick={() => open(l.id)}>
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
              {l.endless ? <Endless className="size-5" strokeWidth={1.7} aria-hidden /> : <ListMusic className="size-[18px]" strokeWidth={1.7} aria-hidden />}
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="text-[15px] leading-5 font-medium">{l.name}</span>
              <span className="text-[13px] leading-[18px] text-muted-foreground">{l.about}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

interface ListAnswer {
  id: string;
  name: string;
  about: string;
  endless: boolean;
  seed: number;
  items: m.MusicItem[];
}

export function List({ home, id, back, open }: { home: Home; id: string; back: () => void; open: (artist: string) => void }) {
  // Without a seed a random list would be another one each time something changes.
  const [seed, setSeed] = useState<number | null>(null);
  const list = useFetched<ListAnswer>(`/api/music/list/${id}${seed === null ? '' : `?seed=${seed}`}`);
  const { data } = list;
  const account = m.songStart(home);
  const play = (first?: number) => data && void act.playSelf(id, data.seed, first);
  return (
    <>
      <Back to="Lists" onClick={back} />
      {!data ? (
        <Unread of={list} pictures />
      ) : (
        <>
          <h3 className={`${TITLE} mt-2`}>{data.name}</h3>
          <p className="mt-1 mb-4 text-[14px] leading-5 text-muted-foreground">{data.about}</p>
          <PlayAll onClick={() => play()}>Play</PlayAll>
          {id.startsWith('random') && (
            <Button variant="outline" className="press -mt-1 mb-3 h-11 w-full rounded-full text-[14px]" disabled={list.busy} onClick={() => setSeed(Math.floor(Math.random() * 1e6))}>
              Another one
            </Button>
          )}
          <Items items={data.items} account={account} onArtist={open} onPlay={(_, at) => play(at)} />
          {data.endless && <p className="py-4 text-center text-[13px] text-muted-foreground">It goes on for ever from here.</p>}
        </>
      )}
    </>
  );
}

// ---- podcasts

export function Podcasts({ home, open }: { home: Home; open: (uri: string) => void }) {
  const shows = useFetched<{ podcasts: m.MusicItem[] }>('/api/music/podcasts', m.val(home, 'music.library'));
  if (!shows.data) return <Unread of={shows} pictures />;
  if (!shows.data.podcasts.length) return <Note>No podcasts yet. Those you follow in Spotify show here.</Note>;
  return (
    <ul>
      {shows.data.podcasts.map((p) => (
        <li key={p.uri} className="border-t border-border first:border-t-0">
          <button type="button" className={BUTTON_ROW} onClick={() => open(p.uri)}>
            <Art src={p.art} kind="podcast" className="size-11">
              <Podcast className="size-[18px]" strokeWidth={1.7} aria-hidden />
            </Art>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="truncate text-[15px] leading-5 font-medium">{p.title}</span>
              <span className="truncate text-[13px] leading-[18px] text-muted-foreground">{p.artists}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

interface PodcastAnswer {
  state: 'ready' | 'looking' | 'none' | 'failed';
  podcast: (m.MusicItem & { about?: string }) | null;
  items: m.Episode[];
  more: boolean;
}

export function OnePodcast({ home, uri, back }: { home: Home; uri: string; back: () => void }) {
  const [from, setFrom] = useState(0);
  const [before, setBefore] = useState<m.Episode[]>([]);
  // Marking one as heard changes the library, and so this list.
  const show = useFetched<PodcastAnswer>(`/api/music/podcast?uri=${encodeURIComponent(uri)}&from=${from}`, `${m.val(home, 'music.facts')} ${m.val(home, 'music.library')}`);
  const { data } = show;
  const episodes = [...before, ...(data?.items ?? [])];
  return (
    <>
      <Back to="Podcasts" onClick={back} />
      {!data ? (
        <Unread of={show} pictures />
      ) : (
        <>
          <div className="mt-2 mb-4 flex items-center gap-4">
            <Art src={data.podcast?.art ?? ''} kind="podcast" className="size-24 rounded-2xl" />
            <div className="min-w-0">
              <h3 className={TITLE}>{data.podcast?.title ?? 'Podcast'}</h3>
              <p className="text-[14px] text-muted-foreground">{data.podcast?.artists}</p>
            </div>
          </div>
          {data.podcast?.about && <p className="mb-3 line-clamp-4 text-[14px] leading-5 text-muted-foreground">{data.podcast.about}</p>}
          {episodes.length > 0 && <Items items={episodes} account={m.songStart(home)} alone />}
          {data.state === 'looking' && <Waiting pictures />}
          {data.state === 'failed' && <Note>The episodes could not be fetched now.</Note>}
          {(data.state === 'none' || (data.state === 'ready' && !episodes.length)) && <Note>This show has no episodes here.</Note>}
          {data.more && (
            <Button
              variant="outline"
              className="press mt-4 h-11 w-full rounded-full text-[14px]"
              disabled={show.busy}
              onClick={() => {
                setBefore(episodes);
                setFrom(episodes.length);
              }}
            >
              Show older ones
            </Button>
          )}
        </>
      )}
    </>
  );
}
