import { describe, expect, test } from 'vitest';
import { Sharpness } from '../src/city/sharpness.ts';

const after = (seconds: number, gap: (n: number) => number) => {
  const points = new Sharpness(1.5, 1000 / 60);
  for (let [spent, n] = [0, 0]; spent < seconds * 1000; spent += gap(n++)) points.took(gap(n));
  return points.scale;
};

describe('fewer points instead of fewer pictures', () => {
  test('a computer that can follow keeps all of them', () => {
    expect(after(60, () => 16.7)).toBe(1.5);
    expect(after(60, (n) => (n % 5 ? 16.7 : 50))).toBe(1.5);
  });
  test('one that is a little too slow loses some', () => {
    expect(after(4.5, () => 40)).toBeCloseTo(1.5 * 0.82 * 0.82, 5);
  });
  test('one that draws two pictures a second goes down at once, and not below half', () => {
    expect(after(8, () => 500)).toBeLessThan(0.7);
    expect(after(60, () => 500)).toBe(0.5);
  });
  test('a page that was in the background is not slow', () => {
    expect(after(300, (n) => (n % 2 ? 16.7 : 20_000))).toBe(1.5);
  });
  test('one that needs four seconds for each picture is', () => {
    expect(after(30, () => 4000)).toBe(0.5);
  });
  test('the first seconds do not count for much', () => {
    expect(after(30, (n) => (n < 6 ? 300 : 16.7))).toBe(1.5);
  });
  test('a computer that was busy for a while gets them back', () => {
    const busy = (n: number) => (n < 200 ? 40 : 16.7);
    expect(after(9, busy)).toBeLessThan(1);
    expect(after(70, busy)).toBe(1.5);
  });
  test('one that cannot follow is not asked again and again', () => {
    const points = new Sharpness(1.5, 1000 / 60);
    let [tries, before] = [0, points.scale];
    for (let spent = 0; spent < 600_000;) {
      const gap = points.scale > 1.1 ? 40 : 16.7;
      points.took(gap);
      spent += gap;
      if (points.scale > before) tries++;
      before = points.scale;
    }
    expect(tries).toBeGreaterThan(1);
    expect(tries).toBeLessThan(6);
  });
});
