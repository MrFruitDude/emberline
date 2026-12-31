import { expect, test } from 'bun:test';
import { isStill, swing } from './spring';

const settle = (dt: number, velocity = 0) => {
  let s = { value: 1, velocity };
  let time = 0;
  let least = 1;
  while (!isStill(s, 0) && time < 5) {
    s = swing(s, 0, 28, dt);
    time += dt;
    least = Math.min(least, s.value);
  }
  return { time, least };
};

test('a card settles in well under a second, with hardly any swing past its place', () => {
  const { time, least } = settle(1 / 60);
  expect(time).toBeLessThan(0.75);
  expect(least).toBeGreaterThan(-0.02);
});

test('slow frames lead to the same place as fast ones', () => {
  let slow = { value: 1, velocity: -3 };
  let fast = { value: 1, velocity: -3 };
  for (let i = 0; i < 4; i++) slow = swing(slow, 0, 28, 0.064);
  for (let i = 0; i < 32; i++) fast = swing(fast, 0, 28, 0.008);
  expect(Math.abs(slow.value - fast.value)).toBeLessThan(0.001);
});
