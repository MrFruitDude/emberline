import { expect, test } from 'bun:test';
import { ticks, valueAt } from '@/components/Trend';
import { lampSteps, marksFor, stepsOf, stretch } from './history';

test('a lamp is dark while it is off, whatever its brightness', () => {
  const on = [{ at_ms: 0, on: true }, { at_ms: 20, on: false }, { at_ms: 40 }, { at_ms: 50, on: true }];
  const level = [{ at_ms: 0, number: 80 }, { at_ms: 10, number: 40 }, { at_ms: 50, number: 60 }];
  expect(lampSteps(on, level)).toEqual([{ at: 0, value: 80 }, { at: 10, value: 40 }, { at: 20, value: 0 }, { at: 40, value: null }, { at: 50, value: 60 }]);
  expect(lampSteps([{ at_ms: 5, on: true }], [])).toEqual([{ at: 5, value: 100 }]);
});

test('a value holds until the next one, and a gap stays a gap', () => {
  const steps = stepsOf([{ at_ms: 10, number: 5 }, { at_ms: 20 }, { at_ms: 30, number: 7 }]);
  expect([5, 10, 19, 25, 99].map((t) => valueAt(steps, t))).toEqual([null, 5, 5, null, 7]);
});

test('an axis has a few round numbers', () => {
  expect(ticks(0, 1700)).toEqual([0, 1000]);
  expect(ticks(17.8, 21.4)).toEqual([18, 20]);
  expect(ticks(0, 105)).toEqual([0, 50, 100]);
});

test('a chart ends at a round moment, so that opening it twice asks for the same', () => {
  const now = new Date(2027, 0, 5, 9, 3).getTime();
  expect(stretch('day', now)).toEqual(stretch('day', now + 60e3));
  const { from, to } = stretch('week', now);
  expect(marksFor('week', from, to).map((m) => m.text)).toHaveLength(7);
});
