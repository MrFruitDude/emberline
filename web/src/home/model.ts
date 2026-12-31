/** Turns the flat list of values into lamps, rooms, speakers and weather. No I/O. */
import type { Home, Value } from '@/lib/home';

type View = Pick<Home, 'items' | 'asked'>;

export const val = (h: View, id: string): Value =>
  h.asked.has(id) ? (h.asked.get(id) as Value) : (h.items.get(id)?.value ?? null);
const num = (h: View, id: string) => {
  const v = val(h, id);
  return typeof v === 'number' ? v : null;
};
const text = (h: View, id: string) => {
  const v = val(h, id);
  return typeof v === 'string' ? v : null;
};
const flag = (h: View, id: string) => {
  const v = val(h, id);
  return typeof v === 'boolean' ? v : null;
};

const upper = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const list = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const count = (n: number, one: string) => `${WORDS[n] ?? n} ${one}${n === 1 ? '' : 's'}`;

export const degrees = (n: number) =>
  `${n.toLocaleString('en-CA', { maximumFractionDigits: 1 }).replace(/^-0$/, '0').replace('-', '\u2212')}\u00B0`;
export const clock = (at: string | number) =>
  new Date(at).toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', hour12: false });

/** Everything with an id like `start<id>end`, sorted by name. */
function each(h: View, start: string, end: string) {
  const out: { id: string; name: string }[] = [];
  for (const [key, item] of h.items) {
    if (key.startsWith(start) && key.endsWith(end)) out.push({ id: key.slice(start.length, -end.length), name: item.name });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

// ---- lights

export const WARM = 'rgb(255 206 138)';

/** What a lamp looks like: CIE x and y, or a colour temperature, as a screen colour. */
export function screenColour(mirek: number | null, x: number | null, y: number | null): string {
  if (mirek) {
    const t = Math.min(1, Math.max(0, (mirek - 153) / 347));
    return `rgb(255 ${Math.round(240 - 74 * t)} ${Math.round(226 - 156 * t)})`;
  }
  if (!x || !y) return WARM;
  const X = x / y;
  const Z = (1 - x - y) / y;
  const rgb = [
    3.2406 * X - 1.5372 - 0.4986 * Z,
    -0.9689 * X + 1.8758 + 0.0415 * Z,
    0.0557 * X - 0.204 + 1.057 * Z,
  ].map((c) => Math.max(0, c));
  const top = Math.max(...rgb) || 1;
  return `rgb(${rgb.map((c) => Math.round(255 * (c / top) ** (1 / 2.2))).join(' ')})`;
}

export interface Lamp {
  id: string;
  name: string;
  /** `null` while it is out of reach. */
  on: boolean | null;
  level: number | null;
  colour: string;
  hasColour: boolean;
  /** One lamp, or every lamp in a room. */
  kind: 'light' | 'group';
}

export function lamps(h: View): Lamp[] {
  const all = each(h, 'hue.', '.on').map(({ id, name }): Lamp => {
    const k = `hue.${id}`;
    return {
      id,
      name,
      on: flag(h, `${k}.on`),
      level: num(h, `${k}.brightness`),
      colour: screenColour(num(h, `${k}.mirek`), num(h, `${k}.color_x`), num(h, `${k}.color_y`)),
      hasColour: h.items.has(`${k}.color_x`),
      kind: 'light',
    };
  });
  // Lamps without power go last, so they do not sit between the ones that work.
  return [...all.filter((l) => l.on !== null), ...all.filter((l) => l.on === null)];
}

export const lightRooms = (h: View): Lamp[] =>
  each(h, 'hue.', '.group_on')
    .filter((g) => !g.name.startsWith('hue.'))
    .map(({ id, name }) => ({
      id,
      name,
      on: flag(h, `hue.${id}.group_on`),
      level: num(h, `hue.${id}.group_brightness`),
      colour: WARM,
      hasColour: true,
      kind: 'group',
    }));

export const scenes = (h: View) =>
  each(h, 'hue.', '.scene').map((s) => ({ ...s, on: flag(h, `hue.${s.id}.scene`) === true }));

export const lampState = (l: Lamp) =>
  l.on === null ? 'Out of reach' : !l.on ? 'Off' : l.level === null ? 'On' : `${Math.max(1, Math.round(l.level))}%`;

/** How strongly its picture glows. Even a dimmed lamp is plainly on. */
export const lampLight = (l: Lamp) => (l.on ? 0.62 + (0.38 * (l.level ?? 100)) / 100 : 0);

// ---- music

export type SpeakerKind = 'speaker' | 'display' | 'tv' | 'soundbar';

export function speakerKind(name: string, said: string | null = null): SpeakerKind {
  if (said === 'speaker' || said === 'display' || said === 'tv' || said === 'soundbar') return said;
  if (/\b(tv|television)\b/i.test(name)) return 'tv';
  if (/sound ?bar/i.test(name)) return 'soundbar';
  if (/\b(display|screen|hub|portal)\b/i.test(name)) return 'display';
  return 'speaker';
}

export interface Speaker {
  id: string;
  name: string;
  kind: SpeakerKind;
  chosen: boolean;
  connected: boolean;
  volume: number | null;
  /** How long it waits so that all rooms are heard together, in ms. */
  delay: number | null;
  /** Music is coming out of it now. */
  playing: boolean;
}

export const speakers = (h: View): Speaker[] =>
  each(h, 'room.', '.chosen').map(({ id, name }) => {
    const chosen = flag(h, `room.${id}.chosen`) === true;
    const connected = flag(h, `room.${id}.connected`) !== false;
    return {
      id,
      name,
      kind: speakerKind(name, text(h, `room.${id}.kind`)),
      chosen,
      connected,
      volume: num(h, `room.${id}.volume`),
      delay: num(h, `room.${id}.delay`),
      playing: chosen && connected && flag(h, 'music.playing') === true,
    };
  });

export function speakerState(s: Speaker, playing: boolean) {
  if (!s.chosen) return 'Off';
  if (playing && !s.connected) return 'Waiting for the speaker';
  return s.playing ? 'Playing' : 'Ready';
}

export const song = (h: View) => {
  const playing = flag(h, 'music.playing');
  const title = text(h, 'music.title');
  return {
    title: playing !== null && title ? title : null,
    artists: text(h, 'music.artists') ?? '',
    playing: playing === true,
    account: text(h, 'music.account'),
    signIn: text(h, 'music.sign_in') ?? '',
  };
};

/** Speakers that ask to join, as `join.<id>.waiting` with an optional `join.<id>.code`. */
export const joining = (h: View) =>
  each(h, 'join.', '.waiting')
    .filter((j) => val(h, `join.${j.id}.waiting`) === true)
    .map((j) => ({ ...j, code: text(h, `join.${j.id}.code`), kind: speakerKind(j.name, text(h, `join.${j.id}.kind`)) }));

export interface Group {
  id: string;
  name: string;
  /** The ids of its speakers. */
  rooms: string[];
  /** Exactly these speakers play along now. */
  chosen: boolean;
  /** "All speakers" always exists and cannot be changed. */
  fixed: boolean;
}

export function groups(h: View, all = speakers(h)): Group[] {
  const now = all.filter((s) => s.chosen).map((s) => s.id);
  return each(h, 'group.', '.rooms')
    .filter((g) => text(h, `group.${g.id}.rooms`))
    .map((g) => {
      // A speaker's name may itself contain a comma, so look for names instead of cutting at commas.
      const names = `, ${text(h, `group.${g.id}.rooms`)}, `;
      const rooms = all.filter((s) => names.includes(`, ${s.name}, `)).map((s) => s.id);
      return { ...g, rooms, chosen: rooms.length > 0 && rooms.join() === now.join(), fixed: g.id === 'all-speakers' };
    })
    .sort((a, b) => Number(b.fixed) - Number(a.fixed));
}

// ---- heating

export interface Thermostat {
  id: string;
  name: string;
  now: number | null;
  goal: number | null;
  watts: number | null;
}

export const thermostats = (h: View): Thermostat[] =>
  each(h, 'hilo.', '.target').map(({ id, name }) => ({
    id,
    name: upper(name),
    now: num(h, `hilo.${id}.temperature`),
    goal: num(h, `hilo.${id}.target`),
    watts: num(h, `hilo.${id}.power`),
  }));

export function thermostatState(t: Thermostat) {
  if (t.now === null || t.goal === null) return 'Out of reach';
  return t.watts ? `Heating to ${degrees(t.goal)}` : `Set to ${degrees(t.goal)}`;
}

/** The meter is the one with power and no temperature to set. */
export const meterId = (h: View) =>
  each(h, 'hilo.', '.power').find((d) => !h.items.has(`hilo.${d.id}.target`))?.id ?? null;

/** The meter and the heaters are separate readings, and the meter can be the lower one. So each is
 * told by itself, never as a part of the other. */
export function power(h: View) {
  const meter = meterId(h);
  const total = meter ? num(h, `hilo.${meter}.power`) : null;
  const heaters = thermostats(h).reduce((sum, t) => sum + (t.watts ?? 0), 0);
  const kw = (w: number) => `${(w / 1000).toFixed(1)}\u00A0kW`;
  return [total === null ? '' : `The meter reads ${kw(total)}.`, heaters ? `The heaters report ${kw(heaters)}.` : '']
    .filter(Boolean)
    .join(' ');
}

/** Hilo asks homes to heat less when everyone needs power. `null` while nothing is planned. */
export function challenge(h: View, now = new Date()) {
  const phase = text(h, 'hilo.challenge.phase');
  if (!phase || phase === 'none') return null;
  const at = (what: string) => {
    const t = text(h, `hilo.challenge.${what}`);
    return t ? clock(t) : null;
  };
  const start = text(h, 'hilo.challenge.start');
  const between = at('start') && at('end') ? `, ${at('start')} to ${at('end')}` : '';
  const until = (when: string | null) => (when ? ` until ${when}` : '');
  const about =
    phase === 'preheat'
      ? `Heating up beforehand${until(at('start'))}`
      : phase === 'reduction'
        ? `Heating less${until(at('end'))}`
        : phase === 'recovery'
          ? `Warming up again${until(at('recovery'))}`
          : `Planned ${start ? dayName(start, now).toLowerCase() : 'soon'}${between}`;
  return { about, joined: flag(h, 'hilo.challenge.joined') !== false, running: phase !== 'planned' };
}

export const savings = (h: View) => {
  const n = num(h, 'hilo.season.savings');
  return n === null ? null : n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });
};

// ---- looking back

export function dayName(at: string | number, now = new Date()) {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(now) - start(new Date(at))) / 86400e3);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days === -1) return 'Tomorrow';
  return new Date(at).toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' });
}

export interface Point {
  at_ms: number;
  number?: number;
}

/** Cuts a stretch of time into equal parts, each with its average. Points come when something
 * changed, and each counts until the next. `null` is a part about which nothing is known. */
export function evenly(points: Point[], from: number, to: number, parts: number) {
  const step = (to - from) / parts;
  const sums = Array.from({ length: parts }, () => ({ time: 0, sum: 0 }));
  points.forEach((p, i) => {
    if (p.number === undefined) return;
    let at = Math.max(from, p.at_ms);
    const end = Math.min(to, points[i + 1]?.at_ms ?? to);
    while (at < end) {
      const part = Math.min(parts - 1, Math.floor((at - from) / step));
      const stop = Math.min(end, from + (part + 1) * step);
      if (stop <= at) break;
      sums[part].time += stop - at;
      sums[part].sum += (stop - at) * p.number;
      at = stop;
    }
  });
  return sums.map((s, i) => ({ from: from + i * step, to: from + (i + 1) * step, value: s.time ? s.sum / s.time : null }));
}

// ---- rules

export interface RuleItem {
  id: string;
  rule: {
    name: string;
    at?: string | null;
    offset_min?: number | null;
    days?: string[] | null;
    when?: { id: string; on?: boolean | null; above?: number | null; below?: number | null; text?: string | null } | null;
  };
  on: boolean;
  next_ms?: number | null;
  problem?: string | null;
}

const DAYS: Record<string, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };

/** When a rule runs, in plain words. */
export function ruleWords(h: View, { rule: r }: RuleItem) {
  const days = r.days?.length ? `, ${list(r.days.map((d) => DAYS[d] ?? d))}` : '';
  if (r.at) {
    const off = r.offset_min ?? 0;
    const base = /^\d/.test(r.at) ? `At ${r.at}` : off ? `${Math.abs(off)} minutes ${off < 0 ? 'before' : 'after'} ${r.at}` : `At ${r.at}`;
    return base + days;
  }
  const w = r.when;
  if (!w) return '';
  const name = h.items.get(w.id)?.name ?? 'something';
  const what = w.id.split('.').at(-1);
  const change =
    typeof w.above === 'number'
      ? `goes above ${w.above}`
      : typeof w.below === 'number'
        ? `goes below ${w.below}`
        : typeof w.on === 'boolean'
          ? what === 'motion'
            ? w.on
              ? 'sees movement'
              : 'sees no more movement'
            : `turns ${w.on ? 'on' : 'off'}`
          : what === 'button'
            ? 'is pressed'
            : `says \u201C${w.text}\u201D`;
  return `When ${name} ${change}${days}`;
}

export const rulesOn = (h: View) => {
  const all = each(h, 'rule.', '.on');
  return { all: all.length, on: all.filter((r) => flag(h, `rule.${r.id}.on`)).length };
};

// ---- weather

const SKIES: Record<string, string> = {
  clearsky: 'clear',
  fair: 'mostly clear',
  partlycloudy: 'partly cloudy',
  cloudy: 'cloudy',
  fog: 'foggy',
};

export function sky(symbol: string | null) {
  const s = (symbol ?? '').replace(/_.*/, '');
  if (SKIES[s]) return SKIES[s];
  const kind = s.includes('sleet') ? 'sleet' : s.includes('snow') ? 'snow' : s.includes('rain') ? 'rain' : '';
  const force = s.startsWith('light') ? 'light ' : s.startsWith('heavy') ? 'heavy ' : '';
  return `${force}${kind}${s.includes('thunder') ? ' and thunder' : ''}`.trim();
}

export function outside(h: View) {
  const rise = text(h, 'sun.rise');
  const set = text(h, 'sun.set');
  const up = flag(h, 'sun.up') === true;
  return {
    temperature: num(h, 'weather.temperature'),
    sky: sky(text(h, 'weather.symbol')),
    sun: up && set ? `Sunset at ${clock(set)}` : !up && rise ? `Sunrise at ${clock(rise)}` : '',
  };
}

export interface Hour {
  time: string;
  temperature: number;
  symbol: string;
  rain?: number | null;
}

/** Hours in a row with the same weather become one, so a change stands out. */
export function spells(hours: Hour[]) {
  const out: { sky: string; start: string; end: string; low: number; high: number; wet: number }[] = [];
  for (const h of hours) {
    const word = sky(h.symbol);
    const last = out.at(-1);
    if (last?.sky === word) {
      last.end = h.time;
      last.low = Math.min(last.low, h.temperature);
      last.high = Math.max(last.high, h.temperature);
      last.wet += h.rain ?? 0;
    } else out.push({ sky: word, start: h.time, end: h.time, low: h.temperature, high: h.temperature, wet: h.rain ?? 0 });
  }
  return out.map((s) => ({
    ...s,
    sky: upper(s.sky),
    when: `${clock(s.start)} to ${clock(Date.parse(s.end) + 3600e3)}`,
  }));
}

// ---- the one sentence at the top

/** Music leads, also while no speaker has said yet that it plays. */
export function sentence(lit: Lamp[], playing: Speaker[], music = false) {
  const parts: string[] = [];
  if (playing.length > 2) parts.push(`music in ${count(playing.length, 'room')}`);
  else if (playing.length) parts.push(`music in ${list(playing.map((s) => s.name))}`);
  else if (music) parts.push('music playing');
  if (lit.length) parts.push(`${count(lit.length, 'light')} on`);
  return parts.length ? upper(list(parts)) : 'All quiet at home';
}

/** The ember rests low, wakes with music and grows with its volume. Without a home it is out. */
export function ember(link: Home['link'], all: Speaker[]) {
  if (link !== 'up') return 0;
  const heard = all.filter((s) => s.playing);
  return heard.length ? 0.82 + (0.18 * Math.max(...heard.map((s) => s.volume ?? 40))) / 100 : 0.3;
}

// ---- the music library

export interface MusicItem {
  uri: string;
  kind: 'track' | 'station' | 'recording' | 'ambient';
  title: string;
  artists: string;
  album: string;
  seconds: number;
  art: string;
  favourite: boolean;
}

export type LibraryAccount = 'none' | 'signed_out' | 'waiting' | 'ready';
export const libraryAccount = (h: View) => (text(h, 'music.library_account') ?? 'none') as LibraryAccount;

/** Whether songs from Spotify start from this page. Being signed in to the library is not enough: it
 * finds songs, but the player has to be able to start them too. */
export const songStart = (h: View): LibraryAccount => {
  const account = libraryAccount(h);
  return account === 'ready' && flag(h, 'music.can_start_spotify') !== true ? 'none' : account;
};

/** Why an item cannot be started here, or `null` when it can. */
export function blocked(uri: string, account: LibraryAccount): 'apple' | 'spotify' | null {
  if (uri.startsWith('apple:')) return 'apple';
  return uri.startsWith('spotify:') && account !== 'ready' ? 'spotify' : null;
}

/** Where a playlist lives. Empty for one made here. */
export type PlaylistHome = 'spotify' | 'apple' | '';
export const canPlayList = (from: PlaylistHome, start: LibraryAccount) => from === '' || (from === 'spotify' && start === 'ready');

/** Playlists that can be played come first, then favourites, then the ones made here. */
export const inOrder = <T extends { from: PlaylistHome; favourite: boolean }>(all: T[], start: LibraryAccount) =>
  [...all].sort(
    (a, b) =>
      Number(canPlayList(b.from, start)) - Number(canPlayList(a.from, start)) ||
      Number(b.favourite) - Number(a.favourite) ||
      Number(a.from !== '') - Number(b.from !== '')
  );

/** Spotify never tells an app what is in the playlists it makes itself. The server says so as a
 * problem of the music, but it is about the playlist that is open. */
const HIDDEN = 'Spotify does not show the songs of this playlist';
export const songsHidden = (h: View) => (text(h, 'music.problem') ?? '').startsWith(HIDDEN);

/** Where a Spotify song opens in the Spotify app. */
export function spotifyLink(uri: string) {
  const [, kind, id] = /^spotify:(track|episode|album|playlist):([A-Za-z0-9]+)$/.exec(uri) ?? [];
  return id ? `https://open.spotify.com/${kind}/${id}` : null;
}

export const duration = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h ? `${h}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
};

export function nowPlaying(h: View) {
  const playing = flag(h, 'music.playing');
  const station = text(h, 'music.station') ?? '';
  const song = text(h, 'music.title') ?? '';
  const artists = text(h, 'music.artists') ?? '';
  const source = text(h, 'music.source') ?? '';
  const title = playing === null ? '' : song || station;
  return {
    title: title || null,
    about: [artists, song && station ? station : ''].filter(Boolean).join(', '),
    art: text(h, 'music.art') ?? '',
    source,
    playing: playing === true,
    length: num(h, 'music.length') ?? 0,
    started: num(h, 'music.started_ms') ?? 0,
    position: num(h, 'music.position') ?? 0,
    problem: songsHidden(h) ? '' : (text(h, 'music.problem') ?? ''),
    shuffle: flag(h, 'music.shuffle') === true,
    repeat: (text(h, 'music.repeat') || 'off') as 'off' | 'all' | 'one',
    crossfade: num(h, 'music.crossfade') ?? 0,
    // Spotify leads what was started in its app, and whole playlists of its own. Without the library's
    // sign-in, nobody here can skip in those.
    canSkip: source !== 'spotify' || libraryAccount(h) === 'ready',
  };
}
export type Now = ReturnType<typeof nowPlaying>;

/** Seconds into what is playing. */
export const heardFor = (n: Now, now = Date.now()) => {
  const at = n.playing && n.started ? (now - n.started) / 1000 : n.position;
  return Math.max(0, n.length ? Math.min(n.length, at) : at);
};

// ---- putting the rooms in time

export interface TunedRoom {
  room: string;
  name: string;
  heard: boolean;
  late_ms?: number | null;
}
export interface Tuning {
  stage: string;
  why: string;
  seconds: number;
  reference: string;
  clipped: boolean;
  applied: boolean;
  can_undo: boolean;
  rooms: TunedRoom[];
}

export const tuneStage = (h: View) => text(h, 'tune.stage') ?? 'idle';
export const tuneRuns = (stage: string) => ['waking', 'playing', 'waiting', 'working'].includes(stage);

const WHY: Record<string, string> = {
  rooms: 'Choose at least two rooms, and at most twelve.',
  asleep: 'Fewer than two speakers answered. Check that they are switched on.',
  music: 'Music started. Pause it and try again.',
  stopped: 'Stopped.',
  late: 'The recording did not arrive. Keep this page open and try again.',
  short: 'The recording was too short.',
  silent: 'The microphone recorded nothing. Check that this page may use it.',
  unheard: 'Fewer than two rooms were heard. Turn them up a little, or stand where you can hear them.',
  unsteady: 'The recording has gaps. Keep the phone still and the page open.',
};
export const tuneWhy = (why: string) => WHY[why] ?? 'That did not work.';

/** Nobody hears less than 5 ms. */
export function tuneResult(r: TunedRoom, reference = ''): { words: string; tone: 'up' | 'down' | 'none'; off: boolean } {
  if (!r.heard || typeof r.late_ms !== 'number') return { words: 'Not heard', tone: 'down', off: false };
  if (r.room === reference) return { words: 'Stays as it is', tone: 'none', off: false };
  const ms = Math.round(Math.abs(r.late_ms));
  if (ms < 5) return { words: 'In time', tone: 'up', off: false };
  return { words: `${ms} ms ${r.late_ms > 0 ? 'late' : 'early'}`, tone: 'none', off: true };
}
