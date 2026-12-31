/** The home's own rules in plain words, and as a form fills them in. No I/O. */
import type { Home } from '@/lib/home';
import { degrees, list, upper } from './model';

type View = Pick<Home, 'items' | 'asked'>;

/** As the server stores them. What does not apply is missing or `null`. */
export interface When {
  id: string;
  on?: boolean | null;
  above?: number | null;
  below?: number | null;
  text?: string | null;
}
export interface Act {
  light?: string | null;
  group?: string | null;
  scene?: string | null;
  thermostat?: number | null;
  on?: boolean | null;
  percent?: number | null;
  mirek?: number | null;
  celsius?: number | null;
}
export interface Rule {
  name: string;
  at?: string | null;
  offset_min?: number | null;
  days?: string[] | null;
  when?: When | null;
  from?: string | null;
  until?: string | null;
  only_if?: When[] | null;
  then: Act[];
}
export interface RuleItem {
  id: string;
  rule: Rule;
  on: boolean;
  next_ms?: number | null;
  problem?: string | null;
}

export const DAYS = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
] as const;

export const SUN = [
  ['sunset', 'Sunset'],
  ['sunrise', 'Sunrise'],
  ['dusk', 'Dusk'],
  ['dawn', 'Dawn'],
] as const;

// ---- what a rule can look at

/** `becomes` is for the moment something changes, `is` for how it has to be. */
export type Watched = { id: string; name: string; group: string } & (
  | { kind: 'yes'; becomes: [on: string, off: string]; is: [on: string, off: string] }
  | { kind: 'number'; unit: string; start: number; step: number }
  | { kind: 'words'; options: [text: string, becomes: string][] }
);

const PRESSES: [string, string][] = [
  ['initial_press', 'is pressed'],
  ['long_press', 'is held down'],
  ['short_release', 'is let go after a short press'],
  ['long_release', 'is let go after a long press'],
];
const PHASES: [string, string][] = [
  ['planned', 'is planned'],
  ['preheat', 'begins to preheat'],
  ['reduction', 'begins'],
  ['recovery', 'is over and it warms up'],
];
const switches: Watched & { kind: 'yes' } = { id: '', name: '', group: '', kind: 'yes', becomes: ['turns on', 'turns off'], is: ['is on', 'is off'] };
const number = (unit: string, start: number, step = 1) => ({ kind: 'number' as const, unit, start, step });

/** Everything that can start a rule or be a condition, in the order of the page. */
export function watched(h: View): Watched[] {
  const out: Watched[] = [];
  for (const [id, item] of h.items) {
    const what = id.split('.').at(-1);
    const named = !item.name.startsWith('hue.');
    const at = { id, name: upper(item.name) };
    if (id.startsWith('hue.') && named) {
      if (what === 'on') out.push({ ...switches, ...at, group: 'Lights' });
      if (what === 'group_on') out.push({ ...switches, ...at, name: `Lights in ${item.name}`, group: 'Lights' });
      if (what === 'motion') out.push({ ...at, group: 'Sensors', kind: 'yes', becomes: ['sees movement', 'sees no more movement'], is: ['sees movement', 'sees no movement'] });
      if (what === 'button') out.push({ ...at, group: 'Sensors', kind: 'words', options: PRESSES });
      if (what === 'temperature') out.push({ ...at, name: `${item.name}, temperature`, group: 'Sensors', ...number('°', 20, 0.5) });
      if (what === 'battery') out.push({ ...at, name: `${item.name}, battery`, group: 'Sensors', ...number('%', 15, 5) });
    }
    if (id.startsWith('hilo.')) {
      if (what === 'temperature') out.push({ ...at, name: `${at.name}, temperature`, group: 'Heating', ...number('°', 18, 0.5) });
      if (what === 'power') out.push({ ...at, name: `${at.name}, power`, group: 'Heating', ...number(' W', 1000, 100) });
      if (id === 'hilo.challenge.phase') out.push({ ...at, name: 'Hilo challenge', group: 'Heating', kind: 'words', options: PHASES });
    }
    if (id === 'weather.temperature') out.push({ ...at, name: 'Temperature outside', group: 'Outside', ...number('°', 0, 1) });
    if (id === 'weather.wind') out.push({ ...at, name: 'Wind outside', group: 'Outside', ...number(' km/h', 40, 5) });
    if (id === 'weather.humidity') out.push({ ...at, name: 'Humidity outside', group: 'Outside', ...number('%', 80, 5) });
    if (id === 'sun.up') out.push({ ...at, name: 'The sun', group: 'Outside', kind: 'yes', becomes: ['rises', 'sets'], is: ['is up', 'is down'] });
    if (id === 'music.playing') out.push({ ...at, name: 'Music', group: 'Music', kind: 'yes', becomes: ['starts', 'stops'], is: ['is playing', 'is not playing'] });
  }
  const order = ['Sensors', 'Lights', 'Heating', 'Outside', 'Music'];
  return out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/** A sensible first answer once somebody chose what to look at. */
export const firstWhen = (w: Watched): When => (w.kind === 'yes' ? { id: w.id, on: true } : w.kind === 'number' ? { id: w.id, below: w.start } : { id: w.id, text: w.options[0][0] });

const amount = (n: number, unit: string) => (unit === '°' ? degrees(n) : `${n.toLocaleString('en-CA')}${unit}`);

/** `becomes`: the moment it changes. Otherwise how things are. */
export function whenWords(all: Watched[], w: When, becomes: boolean) {
  const what = all.find((x) => x.id === w.id);
  const name = what?.name ?? 'Something that is not here now';
  const unit = what?.kind === 'number' ? what.unit : '';
  const parts: string[] = [];
  if (typeof w.above === 'number') parts.push(`${becomes ? 'goes' : 'is'} above ${amount(w.above, unit)}`);
  if (typeof w.below === 'number') parts.push(`${becomes && !parts.length ? 'goes' : parts.length ? '' : 'is'} below ${amount(w.below, unit)}`.trim());
  if (typeof w.on === 'boolean') {
    const words = what?.kind === 'yes' ? (becomes ? what.becomes : what.is) : becomes ? switches.becomes : switches.is;
    parts.push(words[w.on ? 0 : 1]);
  }
  if (typeof w.text === 'string') {
    const known = what?.kind === 'words' ? what.options.find(([t]) => t === w.text)?.[1] : undefined;
    parts.push(known ?? `says “${w.text}”`);
  }
  return `${name} ${parts.join(' and ')}`;
}

/** When a rule runs. */
export function startWords(h: View, r: Rule, all = watched(h)) {
  let out = '';
  if (r.at) {
    const off = r.offset_min ?? 0;
    out = off ? `${Math.abs(off)} ${Math.abs(off) === 1 ? 'minute' : 'minutes'} ${off < 0 ? 'before' : 'after'} ${r.at}` : `At ${r.at}`;
  } else if (r.when) out = `When ${lower(whenWords(all, r.when, true))}`;
  const days = r.days ?? [];
  if (days.length && days.length < 7) out += `, ${daysWords(days)}`;
  if (r.from && r.until) out += `, between ${r.from} and ${r.until}`;
  if (r.only_if?.length) out += `, only while ${list(r.only_if.map((w) => lower(whenWords(all, w, false))))}`;
  return out;
}
const lower = (s: string) => (s.startsWith('The sun') || s.startsWith('Music') || s.startsWith('Lights in') || /^(Temperature|Wind|Humidity) outside/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

export function daysWords(days: string[]) {
  const has = (...d: string[]) => d.length === days.length && d.every((x) => days.includes(x));
  if (has('mon', 'tue', 'wed', 'thu', 'fri')) return 'on weekdays';
  if (has('sat', 'sun')) return 'at weekends';
  return `on ${list(DAYS.filter(([d]) => days.includes(d)).map(([, name]) => name))}`;
}

// ---- what a rule can do

export interface Target {
  /** `light:ID` and so on, for a list to choose from. */
  key: string;
  name: string;
  group: 'Lights' | 'Rooms' | 'Scenes' | 'Heating';
  kind: 'light' | 'group' | 'scene' | 'thermostat';
  id: string;
  dims: boolean;
}

export function targets(h: View): Target[] {
  const out: Target[] = [];
  for (const [key, item] of h.items) {
    const [family, id, what] = key.split('.');
    const add = (kind: Target['kind'], group: Target['group'], name = item.name, dims = false) => out.push({ key: `${kind}:${id}`, name, group, kind, id, dims });
    if (family === 'hue' && !item.name.startsWith('hue.')) {
      if (what === 'on') add('light', 'Lights', item.name, h.items.has(`hue.${id}.brightness`));
      if (what === 'group_on') add('group', 'Rooms', `All lights in ${item.name}`, true);
      if (what === 'scene') {
        const room = h.items.get(`hue.${id}.scene_room`)?.value;
        add('scene', 'Scenes', typeof room === 'string' && !item.name.includes(room) ? `${item.name} in ${room}` : item.name);
      }
    }
    if (family === 'hilo' && what === 'target') add('thermostat', 'Heating', upper(item.name));
  }
  const order = ['Lights', 'Rooms', 'Scenes', 'Heating'];
  return out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.name.localeCompare(b.name, undefined, { numeric: true }));
}

const keyOf = (a: Act) => (a.light ? `light:${a.light}` : a.group ? `group:${a.group}` : a.scene ? `scene:${a.scene}` : `thermostat:${a.thermostat}`);
export const targetOf = (all: Target[], a: Act) => all.find((t) => t.key === keyOf(a));

export function firstAct(t: Target): Act {
  if (t.kind === 'thermostat') return { thermostat: Number(t.id), celsius: 20 };
  if (t.kind === 'scene') return { scene: t.id };
  return { [t.kind]: t.id, on: true };
}

export function actWords(all: Target[], a: Act) {
  const name = targetOf(all, a)?.name ?? 'something that is not here now';
  if (typeof a.celsius === 'number') return `${name} to ${degrees(a.celsius)}`;
  if (a.scene) return `scene ${name}`;
  if (a.on === false) return `${name} off`;
  return `${name} ${typeof a.percent === 'number' ? `at ${Math.round(a.percent)}%` : 'on'}`;
}
export const thenWords = (h: View, r: Rule, all = targets(h)) => upper(list(r.then.map((a) => actWords(all, a))));

/** A name for a rule that somebody gave none. */
export function nameFor(h: View, r: Rule) {
  const start = r.when ? whenWords(watched(h), r.when, true) : upper(r.at ?? '');
  const then = thenWords(h, r);
  const both = `${start}, ${then}`;
  return both.length <= 60 ? both : start.slice(0, 60).trim();
}

/** Without what is not used, as the server wants it. */
export function toSend(r: Rule): Rule {
  const clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== '')) as T;
  const out = clean({ ...r, name: r.name.trim(), then: r.then.map(clean) });
  if (out.when) out.when = clean(out.when);
  if (!out.days?.length || out.days.length === 7) delete out.days;
  if (!out.offset_min) delete out.offset_min;
  if (out.only_if?.length) out.only_if = out.only_if.map(clean);
  else delete out.only_if;
  return out;
}

/** Why it cannot be saved yet, or nothing. */
export function missing(r: Rule) {
  if (!r.at && !r.when) return 'Choose when it runs.';
  if (!r.then.length) return 'Choose what it does.';
  if (Boolean(r.from) !== Boolean(r.until)) return 'Give both times, or none.';
  if (r.from && r.from === r.until) return 'The two times are the same.';
  return '';
}
