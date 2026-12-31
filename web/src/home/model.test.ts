import { expect, test } from 'bun:test';
import type { Item, Value } from '@/lib/home';
import { blocked, byDay, canPlayList, challenge, dayInside, dayName, duration, ember, groups, heardFor, hueOf, inOrder, lamps, newcomerWords, nowPlaying, pastedList, power, scenes, spotifyLink, screenColour, sensors, sensorState, sentence, songsHidden, songStart, speakerKind, speakers, spells, tuneResult, tuneWhy, val, xyOf } from './model';

const home = (all: Record<string, [string, Value]>, asked: Record<string, Value> = {}) => ({
  items: new Map(Object.entries(all).map(([id, [name, value]]): [string, Item] => [id, { id, name, value }])),
  asked: new Map(Object.entries(asked)),
});

test('what was just asked for counts until the home answers', () => {
  const h = home({ 'hue.a.on': ['Desk', false] }, { 'hue.a.on': true });
  expect(val(h, 'hue.a.on')).toBe(true);
});

test('lamps without power go last', () => {
  const h = home({ 'hue.a.on': ['Attic', null], 'hue.b.on': ['Lamp 10', true], 'hue.c.on': ['Lamp 2', false] });
  expect(lamps(h).map((l) => l.name)).toEqual(['Lamp 2', 'Lamp 10', 'Attic']);
});

test('a colour temperature wins over a colour, and warm is warmer than cold', () => {
  expect(screenColour(500, 0.2, 0.2)).toBe('rgb(255 166 70)');
  expect(screenColour(153, null, null)).toBe('rgb(255 240 226)');
});

test('the meter and the heaters are told apart, also when the meter is lower', () => {
  const h = home({
    'hilo.1.power': ['Meter', 900],
    'hilo.2.target': ['den', 20],
    'hilo.2.power': ['den', 1400],
  });
  expect(power(h)).toBe('The meter reads 0.9\u00A0kW. The heaters report 1.4\u00A0kW.');
});

test('the sentence names a few rooms and counts many', () => {
  const room = (id: string): [string, [string, Value]] => [`room.${id}.chosen`, [id, true]];
  const two = home({ ...Object.fromEntries(['Den', 'Loft'].map(room)), 'music.playing': ['', true] });
  expect(sentence([], speakers(two))).toBe('Music in Den and Loft');
  const three = home({ ...Object.fromEntries(['Den', 'Loft', 'Hall'].map(room)), 'music.playing': ['', true] });
  expect(sentence([], speakers(three))).toBe('Music in three rooms');
  expect(sentence([], [])).toBe('All quiet at home');
  const [lamp] = lamps(home({ 'hue.a.on': ['A', true] }));
  expect(sentence([lamp], [], true)).toBe('Music playing and one light on');
});

test('the ember is out without a home, low at rest and bright with loud music', () => {
  const h = home({ 'room.a.chosen': ['A', true], 'room.a.volume': ['A', 100], 'music.playing': ['', true] });
  expect(ember('down', speakers(h))).toBe(0);
  expect(ember('up', [])).toBe(0.3);
  expect(ember('up', speakers(h))).toBeCloseTo(1);
});

test('a speaker is drawn as what its name says, unless the server knows better', () => {
  expect(speakerKind('Den TV')).toBe('tv');
  expect(speakerKind('Bedroom display')).toBe('display');
  expect(speakerKind('Kitchen', 'soundbar')).toBe('soundbar');
});

test('hours with the same weather become one spell', () => {
  const at = (h: number) => new Date(2027, 0, 1, h).toISOString();
  const all = spells([
    { time: at(1), temperature: -2, symbol: 'lightsnow', rain: 0.4 },
    { time: at(2), temperature: -5, symbol: 'lightsnow', rain: 0.4 },
    { time: at(3), temperature: -6, symbol: 'clearsky_night' },
  ]);
  expect(all.map((s) => [s.sky, s.when, s.low])).toEqual([
    ['Light snow', '01:00 to 03:00', -5],
    ['Clear', '03:00 to 04:00', -6],
  ]);
});

test('a group is chosen when exactly its speakers play, also with a comma in a name', () => {
  const rooms = {
    'room.a.chosen': ['Den', true],
    'room.b.chosen': ['Loft, upper', true],
    'room.c.chosen': ['Hall', false],
    'group.up.rooms': ['Up', 'Den, Loft, upper'],
    'group.all-speakers.rooms': ['All speakers', 'Den, Loft, upper, Hall'],
    'group.gone.rooms': ['Gone', null],
  } satisfies Record<string, [string, Value]>;
  expect(groups(home(rooms)).map((g) => [g.name, g.rooms.length, g.chosen])).toEqual([
    ['All speakers', 3, false],
    ['Up', 2, true],
  ]);
});

test('a challenge is told by what happens next', () => {
  const at = (h: number) => new Date(2027, 0, 5, h).toISOString();
  const h = (phase: string) =>
    home({
      'hilo.challenge.phase': ['', phase],
      'hilo.challenge.start': ['', at(17)],
      'hilo.challenge.end': ['', at(21)],
    });
  const now = new Date(2027, 0, 5, 9);
  expect(challenge(h('none'), now)).toBeNull();
  expect(challenge(h('planned'), now)?.about).toBe('Planned today, 17:00 to 21:00');
  expect(challenge(h('reduction'), now)?.about).toBe('Heating less until 21:00');
});

test('days have the names people use', () => {
  const now = new Date(2027, 0, 5, 9);
  expect(dayName(+new Date(2027, 0, 5, 1), now)).toBe('Today');
  expect(dayName(+new Date(2027, 0, 4, 23), now)).toBe('Yesterday');
  expect(dayName(+new Date(2027, 0, 6, 1), now)).toBe('Tomorrow');
  expect(dayInside(+new Date(2027, 0, 6, 1), now)).toBe('tomorrow');
  expect(dayInside(+new Date(2027, 0, 1, 1), now)).toBe('Friday, January 1');
});

test('songs that cannot start here are known by their address', () => {
  expect(blocked({ uri: 'apple:track:1' }, 'ready')).toBe('apple');
  // Found in Spotify, still looked for, and found while nobody is signed in.
  expect(blocked({ uri: 'apple:track:1', note: '' }, 'ready')).toBeNull();
  expect(blocked({ uri: 'apple:track:1', note: 'Not looked for yet' }, 'ready')).toBe('apple');
  expect(blocked({ uri: 'apple:track:1', note: '' }, 'none')).toBe('apple');
  expect(blocked({ uri: 'spotify:track:1' }, 'none')).toBe('spotify');
  expect(blocked({ uri: 'spotify:track:1' }, 'ready')).toBeNull();
  expect(blocked({ uri: 'stream:https://radio.example/a' }, 'none')).toBeNull();
  const ready = { 'music.library_account': ['', 'ready'] } satisfies Record<string, [string, Value]>;
  expect(songStart(home(ready))).toBe('none');
  expect(songStart(home({ ...ready, 'music.can_start_spotify': ['', true] }))).toBe('ready');
  expect(spotifyLink('spotify:track:4abC')).toBe('https://open.spotify.com/track/4abC');
  expect(spotifyLink('apple:track:1')).toBeNull();
});

test('a station shows its song, or else itself, and only counts forward while it plays', () => {
  const h = (playing: boolean, song: string) =>
    nowPlaying(home({
      'music.playing': ['', playing], 'music.title': ['', song], 'music.station': ['', 'Radio One'], 'music.source': ['', 'spotify'],
      'music.length': ['', 200], 'music.started_ms': ['', 1000], 'music.position': ['', 42],
    }));
  expect([h(true, '').title, h(true, '').about]).toEqual(['Radio One', '']);
  expect([h(true, 'Song').title, h(true, 'Song').about]).toEqual(['Song', 'Radio One']);
  expect(heardFor(h(true, ''), 31_000)).toBe(30);
  expect(heardFor(h(true, ''), 999_000)).toBe(200);
  expect(heardFor(h(false, ''), 31_000)).toBe(42);
  expect(h(true, '').canSkip).toBe(false);
  expect([duration(65), duration(3671)]).toEqual(['1:05', '1:01:11']);
});

test('a measured room is late, early, in time or not heard', () => {
  const room = (late_ms: number | null, heard = true) => ({ room: 'a', name: 'A', heard, late_ms });
  expect(tuneResult(room(146.2)).words).toBe('146 ms late');
  expect(tuneResult(room(-40)).words).toBe('40 ms early');
  expect(tuneResult(room(4.2))).toMatchObject({ words: 'In time', off: false });
  expect(tuneResult(room(null, false))).toMatchObject({ words: 'Not heard', off: false });
  expect(tuneResult(room(0), 'a').words).toBe('Stays as it is');
  expect(tuneWhy('asleep')).toStartWith('Fewer than two speakers answered');
});

test('playlists that can be played come before those that cannot', () => {
  const list = (name: string, from: 'spotify' | 'apple' | '', favourite = false) => ({ name, from, favourite });
  const all = [list('A', 'apple', true), list('S', 'spotify'), list('F', 'spotify', true), list('Own', '')];
  expect(inOrder(all, 'ready').map((p) => p.name)).toEqual(['A', 'F', 'Own', 'S']);
  expect(inOrder(all, 'none').map((p) => p.name)).toEqual(['Own', 'A', 'F', 'S']);
  expect(canPlayList('apple', 'none')).toBe(false);
});

test('that a playlist hides its songs is not a problem of the music', () => {
  const h = home({ 'music.problem': ['', 'Spotify does not show the songs of this playlist. It can still be played as a whole'] });
  expect(songsHidden(h)).toBe(true);
  expect(nowPlaying(h).problem).toBe('');
});

test('a pasted list loses its bullets, boxes and numbers, and keeps its words', () => {
  expect(pastedList('- Milk\r\n* 2 lemons\n\n\u2022 Tea\n- [ ] Rice\n- [x] Flour\n\u2610 Oats\n1. Eggs\n2 % cream\n3-ply tissues')).toEqual(['Milk', '2 lemons', 'Tea', 'Rice', 'Flour', 'Oats', 'Eggs', '2 % cream', '3-ply tissues']);
});

test('scenes of the same name say which room they are for', () => {
  const h = home({ 'hue.a.scene': ['Relax', true], 'hue.a.scene_room': ['Relax', 'Kitchen'], 'hue.b.scene': ['Relax', false], 'hue.b.scene_room': ['Relax', 'Den'], 'hue.c.scene': ['Film', false], 'hue.c.scene_room': ['Film', 'Den'] });
  expect(scenes(h).map((s) => s.label)).toEqual(['Film', 'Relax, Kitchen', 'Relax, Den']);
});

test('a colour comes back as about the same colour', () => {
  for (const hue of [0, 40, 90, 150, 200, 260, 320]) {
    const { x, y } = xyOf(hue);
    const off = Math.abs((hueOf(x, y) as number) - hue);
    expect(Math.min(off, 360 - off)).toBeLessThan(5);
  }
});

test('the forecast is told by days, without what has passed', () => {
  const now = new Date(2027, 0, 5, 22, 30);
  const hour = (day: number, h: number, temperature: number, symbol: string, rain = 0) => ({ time: new Date(2027, 0, day, h).toISOString(), temperature, symbol, rain });
  const days = byDay([hour(5, 20, -20, 'fog'), hour(5, 22, -4, 'snow', 0.5), hour(5, 23, -5, 'snow', 0.5), hour(6, 0, -6, 'cloudy'), hour(6, 1, -8, 'cloudy'), hour(6, 2, -7, 'fog')], now);
  expect(days).toEqual([{ day: 'Today', sky: 'Snow', low: -5, high: -4, wet: 1 }, { day: 'Tomorrow', sky: 'Cloudy', low: -8, high: -6, wet: 0 }]);
});

test('a sensor is one thing, although each of its readings has an id of its own', () => {
  const h = home({ 'hue.m1.motion': ['Hall sensor', true], 'hue.t1.temperature': ['Hall sensor', 20.25], 'hue.p1.battery': ['Hall sensor', 64], 'hue.b1.button': ['Dimmer', null], 'hue.l1.on': ['Desk', true] });
  expect(sensors(h).map((s) => [s.name, sensorState(s)])).toEqual([['Dimmer', 'Out of reach'], ['Hall sensor', 'Sees movement, 20.3\u00B0, battery 64%']]);
});

test('a found speaker is told by its kind and model', () => {
  const s = { id: 'google-1', name: 'Loft TV', model: 'BRAVIA 4K', kind: 'tv', way: 'google', code: false, problem: '', here: '' } as const;
  expect(newcomerWords(s)).toBe('TV, BRAVIA 4K');
  expect(newcomerWords({ ...s, model: 'Loft TV' })).toBe('TV');
  expect(newcomerWords({ ...s, kind: 'speaker', model: '' })).toBe('Speaker');
});
