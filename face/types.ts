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

/** `name` goes back with the answer. */
export interface Read {
  name: string;
  path: string;
}

/** The card that is open: `now`, `lamp`, `room`, `speaker` or `thermostat`, or nothing. */
export interface Open {
  card?: string;
  id?: string;
  lyrics?: boolean;
}

export interface Hour {
  time: string;
  temperature: number;
  symbol: string;
  rain?: number | null;
}

export interface ListLine {
  id: number;
  name: string;
  done: boolean;
}

export interface ShoppingAnswer {
  items: ListLine[];
}

export interface Station {
  id: string;
  name: string;
}

export interface RadioAnswer {
  stations?: Station[];
}

export interface Item {
  uri: string;
  kind: string;
  title: string;
  artists?: string;
  art?: string;
  favourite?: boolean;
}

export interface QueueLine {
  id: number;
  item: Item;
  radio?: boolean;
}

/** A song that the Spotify app plays next. `key` goes to it. */
export interface AppLine {
  key: string;
  item: Item;
}

export interface AppQueue {
  list?: string;
  rows?: AppLine[];
}

export interface QueueAnswer {
  rows: QueueLine[];
  now: number;
  endless?: string;
  spotify?: AppQueue | null;
}

export interface Line {
  at: number;
  text: string;
}

export interface LyricsAnswer {
  state: string;
  timed?: boolean;
  instrumental?: boolean;
  lines?: Line[];
  source?: string;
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

export interface Sensor {
  id: string;
  name: string;
  state: string;
  reachable: boolean;
  moves: boolean;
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
  can_order: boolean;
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

/** One hour of the forecast as a bar: as high as it is warm, dark where it is wet. */
export interface Bar {
  id: number;
  height: number;
  wet: boolean;
  about: string;
}

/** Hours in a row with the same weather, so a change stands out. */
export interface Spell {
  id: number;
  sky: string;
  when: string;
  range: string;
}

export interface Weather {
  now: string;
  sky: string;
  aside: string;
  bars: Bar[];
  spells: Spell[];
}

export interface Music {
  aside: string;
  song: Song;
  speakers: Speaker[];
  groups: Group[];
  radio: Radio | null;
  links: Link[];
}

export interface Radio {
  on: boolean;
  about: string;
}

/** A line that opens a card of the page. */
export interface Link {
  id: string;
  name: string;
  state: string;
  alarm: boolean;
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
  sensors: Sensor[];
  weather: Weather | null;
  house: Link[];
}

export interface Tint {
  name: string;
  colour: string;
}

export interface LampCard {
  lamp: Lamp;
  about: string;
  kelvin: number | null;
  white: string;
  hue: number | null;
  tints: Tint[];
  scenes: Scene[];
}

export interface SpeakerCard {
  speaker: Speaker;
  about: string;
  delay: number;
  timing: string;
}

export interface ThermostatCard {
  thermostat: Thermostat;
  about: string;
  face: string;
}

export interface QueueRow {
  id: string;
  title: string;
  about: string;
  art: string;
  kind: string;
  clip: boolean;
}

export interface QueueCard {
  title: string;
  rows: QueueRow[];
  first: number;
  note: string;
  ours: boolean;
  waiting: boolean;
  failed: boolean;
}

export interface Lyrics {
  lines: Line[];
  timed: boolean;
  note: string;
  source: string;
  waiting: boolean;
  failed: boolean;
}

export interface NowCard {
  song: Song;
  under: string;
  rooms: string;
  radio: string;
  can_sing: boolean;
  favourite: boolean | null;
  uri: string;
  repeats: string;
  hint: string;
  queue: QueueCard;
  lyrics: Lyrics;
}

/** Only the one that is open is there. None is when its thing has just been removed. */
export interface Card {
  now?: NowCard | null;
  lamp?: LampCard | null;
  speaker?: SpeakerCard | null;
  thermostat?: ThermostatCard | null;
}

export interface Order {
  order: string;
  id?: string;
  group?: boolean;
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
