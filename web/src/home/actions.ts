/** Every command the page can give, in one place. */
import { say, send, type Hope } from '@/lib/home';
import type { Rule } from './rules';
import { degrees, type Group, type Lamp, type Speaker, type Thermostat } from './model';

const lampKey = (l: Lamp, what: 'on' | 'brightness') => `hue.${l.id}.${l.kind === 'group' ? 'group_' : ''}${what}`;

export function switchLamp(l: Lamp, on: boolean) {
  if (l.on === null) return say(`${l.name} is out of reach. Check that it has power.`);
  void send(`/api/hue/${l.kind}/${l.id}`, { on }, [[lampKey(l, 'on'), on]]);
}
export const dimLamp = (l: Lamp, percent: number) =>
  send(`/api/hue/${l.kind}/${l.id}`, { on: true, percent }, [
    [lampKey(l, 'on'), true],
    [lampKey(l, 'brightness'), percent],
  ]);

export type Tint = { mirek: number } | { x: number; y: number };
export const COLOURS: [name: string, tint: Tint, colour: string][] = [
  ['Candle', { mirek: 454 }, '#ffb45e'],
  ['Warm white', { mirek: 366 }, '#ffd6a0'],
  ['Daylight', { mirek: 200 }, '#fff1e4'],
  ['Rose', { x: 0.45, y: 0.24 }, '#ff6fa5'],
  ['Teal', { x: 0.18, y: 0.34 }, '#3fd9c4'],
  ['Blue', { x: 0.17, y: 0.1 }, '#4a6bff'],
];
export function tintLamp(l: Lamp, tint: Tint) {
  const hopes: Hope[] = [[lampKey(l, 'on'), true]];
  if (l.kind === 'light') {
    if ('mirek' in tint) hopes.push([`hue.${l.id}.mirek`, tint.mirek]);
    else hopes.push([`hue.${l.id}.mirek`, null], [`hue.${l.id}.color_x`, tint.x], [`hue.${l.id}.color_y`, tint.y]);
  }
  return send(`/api/hue/${l.kind}/${l.id}`, { on: true, ...tint }, hopes);
}
export const playScene = (id: string) => send(`/api/hue/scene/${id}`);

export const chooseSpeaker = (id: string, on: boolean) => send(`/api/room/${id}`, { on }, [[`room.${id}.chosen`, on]]);
export const setVolume = (id: string, volume: number) =>
  send(`/api/room/${id}`, { volume }, [[`room.${id}.volume`, volume]]);

export async function setHeat(t: Thermostat, celsius: number) {
  if (await send(`/api/hilo/target/${t.id}`, { celsius }, [[`hilo.${t.id}.target`, celsius]])) {
    say(`${t.name} is set to ${degrees(celsius)}`);
  }
}

/** `spotify` makes the speaker appear in the Spotify app. `spotify-library` lets this page find and
 * start songs. */
export type SignIn = 'spotify' | 'spotify-library';
export const startSignIn = (what: SignIn) => send(`/api/sign-in/${what}`);
export const finishSignIn = (what: SignIn, address: string) => send(`/api/sign-in/${what}`, { address });
/** `room` is the name it gets here. */
export const answerJoin = (id: string, accept: boolean, room: string) => send(`/api/join/${id}`, accept ? { accept, room } : { accept });
/** Asks the home network once who is there. The answer comes with `speakers.found`. */
export const lookForSpeakers = () => send('/api/speakers/look');
export const addSpeaker = (id: string, room: string) => send('/api/speakers/add', { id, room });
/** Nothing gives up. */
export const typeCode = (code: string) => send('/api/speakers/code', { code });
export const putWithAll = (id: string, with_all: boolean) => send(`/api/room/${id}`, { with_all }, [[`room.${id}.with_all`, with_all]]);
export const renameRoom = (id: string, name: string) => send(`/api/room/${id}`, { name });
export const setDelay = (id: string, delay: number) => send(`/api/room/${id}`, { delay }, [[`room.${id}.delay`, delay]]);
export const removeRoom = (id: string) => send(`/api/room/${id}/remove`);
/** The loudest room gets this volume, and the others keep their distance to it. */
export const setAllVolumes = (percent: number) => send('/api/volume', { percent });

export const chooseGroup = (g: Group, all: Speaker[]) =>
  send(`/api/group/${g.id}`, { choose: true }, all.map((s): Hope => [`room.${s.id}.chosen`, g.rooms.includes(s.id)]));
/** Makes a group, or changes `old`. */
export const saveGroup = (name: string, rooms: string[], { old, spotify }: { old?: Group; spotify: boolean }) =>
  send(`/api/group/${old ? old.id : encodeURIComponent(name)}`, {
    rooms,
    choose: true,
    ...(spotify !== (old?.spotify ?? false) ? { spotify } : {}),
    ...(old && name !== old.name ? { name } : {}),
  });
export const removeGroup = (g: Group) => send(`/api/group/${g.id}`, { rooms: [] });

export const changeList = (order: object) => send('/api/list', order);
export const switchRule = (id: string, enabled: boolean) => send(`/api/rule/${id}`, { enabled }, [[`rule.${id}.on`, enabled]]);
export const saveRule = (id: string | undefined, rule: Rule) => send(id ? `/api/rule/${id}/change` : '/api/rules', rule);
export const removeRule = (id: string) => send(`/api/rule/${id}/remove`);
export const switchAutomation = (id: string, enabled: boolean) => send(`/api/hue/automation/${id}`, { enabled }, [[`hue.${id}.enabled`, enabled]]);
export const backUp = () => send('/api/backup');
export const runRule = async (id: string, name: string) => {
  if (await send(`/api/rule/${id}/run`)) say(`${name} is running`);
};

// ---- music
export type Control = 'play' | 'pause' | 'next' | 'previous';
export const control = (op: Control) =>
  send('/api/music/control', { op }, op === 'play' || op === 'pause' ? [['music.playing', op === 'play']] : []);
export const seek = (seconds: number) => send('/api/music/control', { op: 'seek', seconds });
export const crossfade = (seconds: number) =>
  send('/api/music/control', { op: 'crossfade', seconds }, [['music.crossfade', seconds]]);
export const shuffle = (on: boolean) => send('/api/music/queue', { op: 'shuffle', on }, [['music.shuffle', on]]);
export const repeat = (how: 'off' | 'all' | 'one') =>
  send('/api/music/queue', { op: 'repeat', how }, [['music.repeat', how]]);
export const changeQueue = (order: { op: 'go' | 'remove' | 'move' | 'clear'; id?: number; to?: number }) =>
  send('/api/music/queue', order);
export async function play(what: { uris: string[]; first?: number } | { address: string }, when: 'now' | 'next' | 'last' = 'now') {
  const done = await send('/api/music/play', { ...what, when });
  if (done && when !== 'now') say(when === 'next' ? 'Plays next' : 'Added to the queue');
  return done;
}
/** A whole playlist by its number. */
export async function playList(id: number, when: 'now' | 'last' = 'now') {
  if ((await send('/api/music/play', { playlist: id, when })) && when === 'last') say('Added to the queue');
}
/** A list that makes itself. The seed brings back the random one that somebody looks at. */
export const playSelf = (list: string, seed: number, first?: number) => send('/api/music/play', { list, seed, ...(first === undefined ? {} : { first }) });
/** `any` is My Radio, which changes its stations by itself. Nothing turns the radio off. */
export const playRadio = (station: string) => send('/api/music/radio', { station }, [['music.radio', station]]);
export function setRadio(want: { every?: number; blend?: boolean; level_clips?: boolean; level_songs?: boolean }) {
  const hopes: Hope[] = [];
  if (want.every !== undefined) hopes.push(['music.clip_every', want.every]);
  if (want.blend !== undefined) hopes.push(['music.blend', want.blend]);
  if (want.level_clips !== undefined) hopes.push(['music.level_clips', want.level_clips]);
  if (want.level_songs !== undefined) hopes.push(['music.level_songs', want.level_songs]);
  return send('/api/music/radio', want, hopes);
}
export const stop = () => send('/api/music/control', { op: 'stop' });
/** Settles which Spotify song stands for one of another service, or looks once more. */
export const match = (uri: string, to?: string) => send('/api/music/match', to ? { uri, to } : { uri, again: true });
export const heard = (uri: string, done: boolean) => send('/api/music/heard', done ? { uri, done } : { uri, seconds: 0 });
export const love = (what: { uri: string } | { playlist: number }, on: boolean) => send('/api/music/favourite', { ...what, on });
export const keep = (uri: string, on: boolean) => send('/api/music/keep', { uri, on });
export const changePlaylist = (order: { id?: number; name?: string; add?: string[]; uris?: string[]; remove?: true }) =>
  send('/api/music/playlist', order);
/** Starts a search outside this home. Its answer is ready when `music.found` has the number. */
export async function look(place: 'stations' | 'spotify', text: string): Promise<number | null> {
  try {
    const r = await fetch('/api/music/look', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Emberline': '1' },
      body: JSON.stringify({ place, text }),
    });
    if (r.ok) return ((await r.json()) as { look: number }).look;
    say((await r.text()).trim());
  } catch {
    say('The server did not answer. Check that this phone is on your Tailscale network.');
  }
  return null;
}

/** Sends a measurement's sound. Answers what went wrong, or nothing. */
export async function sendRecording(rate: number, pcm: Int16Array<ArrayBuffer>): Promise<string> {
  try {
    const r = await fetch(`/api/tune/recording/${rate}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream', 'X-Emberline': '1' },
      body: pcm,
    });
    return r.ok ? '' : `The recording was refused: ${(await r.text()).trim() || r.status}`;
  } catch {
    return 'The recording could not be sent. Check that this phone is on your Tailscale network.';
  }
}
