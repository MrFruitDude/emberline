/** How loud the rooms are and how they sound, in words and for a picture. */
import type { Home } from '@/lib/home';
import { val, type TunedRoom } from './model';

type View = Pick<Home, 'items' | 'asked'>;

/** What the home knows of one room. `sound` and `after` are decibels in thirds of an octave from
 * 50 Hz up, as it is and with the correction. */
export interface RoomSound {
  id: string;
  name: string;
  on: boolean;
  measured: boolean;
  trim: number;
  most: number;
  sides: Sides;
  sound: number[];
  after: number[];
  low_end: number;
}
export interface SoundTold {
  on: boolean;
  can_undo: boolean;
  areas: string[][];
  rooms: RoomSound[];
}
export type Sides = 'both' | 'one' | 'left' | 'right';
export const SIDES: readonly (readonly [Sides, string])[] = [['both', 'Stereo'], ['one', 'One box'], ['left', 'Left'], ['right', 'Right']];

export const isReady = (h: View) => val(h, 'sound.ready') === true;
export const isMatched = (h: View) => val(h, 'sound.on') === true;

/** A trim as people say it. */
export const trimWords = (db: number) => (Math.abs(db) < 0.5 ? 'As loud as the others' : `${Math.abs(Math.round(db))} dB ${db > 0 ? 'louder' : 'softer'}`);

const WHY: Record<string, string> = {
  unheard: 'Not heard',
  faint: 'Too faint here',
  changed: 'Not clear',
  far: 'Behind a wall',
  stuck: 'Its volume does not follow',
};

/** What a measurement says of one room's loudness. */
export function loudWords(r: Pick<TunedRoom, 'sound' | 'louder_db'>): { words: string; good: boolean } {
  if (r.sound !== 'good') return { words: WHY[r.sound ?? ''] ?? 'Not heard', good: false };
  const db = r.louder_db;
  if (typeof db !== 'number') return { words: 'Heard well', good: true };
  const size = Math.abs(db);
  if (size < 1.5) return { words: 'As loud as most', good: true };
  return { words: `${size < 4 ? 'A bit ' : size < 9 ? '' : 'Much '}${db > 0 ? 'louder' : 'softer'}`.replace(/^./, (c) => c.toUpperCase()), good: true };
}

/** Rooms that could be measured from another place. */
export const fromElsewhere = (rooms: TunedRoom[]) => rooms.filter((r) => r.sound === 'far' || r.sound === 'faint' || r.sound === 'unheard');

/** From about 160 Hz to 8 kHz, where every speaker is at home. */
const FIRST = 5;
const LAST = 22;

/** One speaker's tone around its own middle level. */
export function toneOf(sound: number[]): number[] {
  const at = sound.slice(7, 20);
  const middle = at.reduce((a, b) => a + b, 0) / Math.max(at.length, 1);
  return sound.map((x) => x - middle);
}

/** How differently the rooms sound on average, in decibels. */
export function unlike(all: number[][]): number {
  if (all.length < 2) return 0;
  let sum = 0;
  for (let b = FIRST; b <= LAST; b++) {
    const here = all.map((t) => t[b]);
    const mean = here.reduce((a, x) => a + x, 0) / here.length;
    sum += here.reduce((a, x) => a + (x - mean) ** 2, 0) / here.length;
  }
  return Math.sqrt(sum / (LAST - FIRST + 1));
}

export const NOTES: readonly (readonly [name: string, from: number, to: number])[] = [['Low', 2, 6], ['Middle', 9, 15], ['High', 19, 23]];
/** The average of some thirds of an octave. */
export const part = (tone: number[], from: number, to: number) => tone.slice(from, to + 1).reduce((a, b) => a + b, 0) / (to - from + 1);
