import { expect, test } from 'bun:test';
import type { Item, Value } from '@/lib/home';
import { firstAct, missing, nameFor, startWords, targets, thenWords, toSend, watched, type Rule } from './rules';

const home = (all: Record<string, [string, Value]>) => ({ items: new Map(Object.entries(all).map(([id, [name, value]]): [string, Item] => [id, { id, name, value }])), asked: new Map() });
const h = home({
  'hue.s.motion': ['Hall sensor', false],
  'hue.b.button': ['Dimmer', 'initial_press x'],
  'hue.l.on': ['Desk', false],
  'hue.l.brightness': ['Desk', 40],
  'hue.p.on': ['Fan', false],
  'hue.g.group_on': ['Kitchen', true],
  'hue.c.scene': ['Relax', false],
  'hue.c.scene_room': ['Relax', 'Kitchen'],
  'hilo.7.target': ['bedroom', 18],
  'hilo.7.temperature': ['bedroom', 18],
  'sun.up': ['Sun is up', true],
});
const rule = (r: Partial<Rule>): Rule => ({ name: '', then: [], ...r });

test('a rule says when it runs', () => {
  expect(startWords(h, rule({ at: 'sunset', offset_min: -20 }))).toBe('20 minutes before sunset');
  expect(startWords(h, rule({ at: '23:30', days: ['sun', 'mon'] }))).toBe('At 23:30, on Monday and Sunday');
  expect(startWords(h, rule({ at: '07:00', days: ['mon', 'tue', 'wed', 'thu', 'fri'] }))).toBe('At 07:00, on weekdays');
  expect(startWords(h, rule({ when: { id: 'hue.s.motion', on: true }, from: '22:00', until: '06:00', only_if: [{ id: 'sun.up', on: false }] }))).toBe('When Hall sensor sees movement, between 22:00 and 06:00, only while the sun is down');
  expect(startWords(h, rule({ when: { id: 'hilo.7.temperature', below: 17.5 } }))).toBe('When Bedroom, temperature goes below 17.5\u00B0');
  expect(startWords(h, rule({ when: { id: 'hue.b.button', text: 'initial_press' } }))).toBe('When Dimmer is pressed');
  // A device that is gone does not break the list.
  expect(startWords(h, rule({ when: { id: 'hue.x.on', on: true } }))).toBe('When Something that is not here now turns on');
});

test('and what it does', () => {
  expect(thenWords(h, rule({ then: [{ light: 'l', on: true, percent: 30 }, { group: 'g', on: false }, { scene: 'c' }, { thermostat: 7, celsius: 17 }] }))).toBe('Desk at 30%, All lights in Kitchen off, scene Relax in Kitchen and Bedroom to 17\u00B0');
  expect(nameFor(h, rule({ at: 'sunset', then: [{ scene: 'c' }] }))).toBe('Sunset, Scene Relax in Kitchen');
});

test('only what the server can do is offered', () => {
  expect(targets(h).map((t) => [t.key, t.dims])).toEqual([['light:l', true], ['light:p', false], ['group:g', true], ['scene:c', false], ['thermostat:7', false]]);
  expect(watched(h).map((w) => w.name)).toEqual(['Dimmer', 'Hall sensor', 'Desk', 'Fan', 'Lights in Kitchen', 'Bedroom, temperature', 'The sun']);
  expect(firstAct(targets(h)[4])).toEqual({ thermostat: 7, celsius: 20 });
});

test('what is sent has no empty fields, and a half finished rule says what is missing', () => {
  const full = rule({ name: ' Dark ', at: 'sunset', offset_min: 0, days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], when: null, only_if: [], then: [{ light: 'l', group: null, on: true, percent: null }] });
  expect(toSend(full)).toEqual({ name: 'Dark', at: 'sunset', then: [{ light: 'l', on: true }] });
  expect(missing(full)).toBe('');
  expect(missing(rule({ at: '07:00' }))).toBe('Choose what it does.');
  expect(missing(rule({ then: [{ scene: 'c' }] }))).toBe('Choose when it runs.');
  expect(missing(rule({ at: '07:00', from: '10:00', then: [{ scene: 'c' }] }))).toBe('Give both times, or none.');
});
