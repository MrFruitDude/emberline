// Written by `face.types` from `face`. Change it there.

/** From this moment on, local time is this far ahead of UTC. */
export interface Shift {
  from_ms: number;
  minutes: number;
}

export interface Sent {
  id: string;
  name?: string | null;
  on?: boolean | null;
  number?: number | null;
  text?: string | null;
}

export interface News {
  seq: number;
  items: Sent[];
}

export interface Lamp {
  id: string;
  name: string;
  on: boolean | null;
  level: number | null;
  state: string;
  colour: string;
  glow: number;
  group: boolean;
  has_colour: boolean;
  has_warmth: boolean;
}

export interface Scene {
  id: string;
  name: string;
  on: boolean;
}

export interface Speaker {
  id: string;
  name: string;
  kind: string;
  chosen: boolean;
  connected: boolean;
  volume: number | null;
  playing: boolean;
  state: string;
}

export interface Group {
  id: string;
  name: string;
  rooms: string[];
  chosen: boolean;
}

export interface Song {
  title: string;
  about: string;
  line: string;
  artists: string;
  art: string;
  source: string;
  playing: boolean;
  length: number;
  started_ms: number;
  position: number;
  can_seek: boolean;
  can_skip: boolean;
  shuffle: boolean;
  repeats: string;
  problem: string;
}

export interface Thermostat {
  id: string;
  name: string;
  now: number | null;
  goal: number | null;
  heating: boolean;
  state: string;
}

export interface Challenge {
  about: string;
  joined: boolean;
  running: boolean;
}

export interface Heating {
  aside: string;
  thermostats: Thermostat[];
  challenge: Challenge | null;
  gateway_lost: boolean;
  meter: string;
  power: string;
}

export interface Outside {
  temperature: number | null;
  sky: string;
  sun: string;
  line: string;
}

export interface Music {
  aside: string;
  song: Song;
  speakers: Speaker[];
  groups: Group[];
}

export interface Lights {
  aside: string;
  lamps: Lamp[];
  rooms: Lamp[];
  scenes: Scene[];
}

/** The most useful thing to do now, as one big button. `order` is what it asks for, or empty when it */
/** opens the card `opens`. */
export interface Main {
  label: string;
  order: string;
  opens: string;
}

export interface Screen {
  link: string;
  notice: string;
  known: boolean;
  sentence: string;
  ember: number;
  outside: Outside;
  main: Main | null;
  music: Music | null;
  lights: Lights | null;
  heating: Heating | null;
}

export interface Order {
  order: string;
  id?: string;
  on?: boolean | null;
  number?: number | null;
  word?: string;
}

/** A message for the server. The answer goes to `Home.answered` with the same number. */
export interface Post {
  order: number;
  path: string;
  body: string;
}
