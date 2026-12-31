import { expect, test } from 'bun:test';
import { fromElsewhere, loudWords, toneOf, trimWords, unlike } from './sound';

test('loudness is told in words that need no decibels', () => {
  expect(loudWords({ sound: 'good', louder_db: 0.9 }).words).toBe('As loud as most');
  expect(loudWords({ sound: 'good', louder_db: -3 }).words).toBe('A bit softer');
  expect(loudWords({ sound: 'good', louder_db: 6 }).words).toBe('Louder');
  expect(loudWords({ sound: 'good', louder_db: -14 }).words).toBe('Much softer');
  expect(loudWords({ sound: 'far' })).toEqual({ words: 'Behind a wall', good: false });
  expect(trimWords(0.2)).toBe('As loud as the others');
  expect(trimWords(-3)).toBe('3 dB softer');
});

test('tone does not depend on loudness, and alike is 0', () => {
  const flat = Array.from({ length: 26 }, () => -40);
  const bright = flat.map((x, i) => x + i - 13);
  expect(unlike([toneOf(flat), toneOf(flat.map((x) => x + 20))])).toBeCloseTo(0);
  expect(unlike([toneOf(flat), toneOf(bright)])).toBeGreaterThan(2);
  expect(unlike([toneOf(flat)])).toBe(0);
});

test('rooms behind a door are offered another place', () => {
  const room = (name: string, sound: string) => ({ room: name, name, heard: true, sound });
  expect(fromElsewhere([room('a', 'good'), room('b', 'far'), room('c', 'stuck')]).map((r) => r.room)).toEqual(['b']);
});
