import { describe, expect, it } from 'vitest';
import { nightLookAt } from '../src/render/night/night-look';
import { torchChance, torchLit } from '../src/render/night/torch-flame';

const at = (hour: number): number => (hour - 6) * 100;

describe('nightLookAt', () => {
  it('leaves the day as it is', () => {
    for (const hour of [6, 12, 19, 30]) expect(nightLookAt(at(hour))).toEqual({ light: [1, 1, 1], darkness: 0 });
  });

  it('is dim and blue at night and warm at dusk', () => {
    const [r, g, b] = nightLookAt(at(24)).light;
    expect(Math.max(r, g)).toBeLessThan(b);
    expect(b).toBeLessThan(0.8);
    const dusk = nightLookAt(at(19.8)).light;
    expect(dusk[0]).toBeGreaterThan(dusk[2] * 1.5);
  });

  it('never jumps, not even at midnight', () => {
    for (let tick = 0; tick < 2400; tick++) {
      const [a, b] = [nightLookAt(tick).light, nightLookAt(tick + 1).light];
      for (const i of [0, 1, 2]) expect(Math.abs(a[i] - b[i])).toBeLessThan(0.02);
    }
  });
});

describe('torchLit', () => {
  it('lets torches catch one after another, all of them before the night is full', () => {
    const chances = Array.from({ length: 200 }, (_, i) => torchChance(i, 0));
    const burning = (darkness: number): number => chances.filter((chance) => torchLit(darkness, chance) > 0).length;
    expect(burning(0.1)).toBe(0);
    expect(burning(0.45)).toBeGreaterThan(60);
    expect(burning(0.45)).toBeLessThan(140);
    expect(chances.every((chance) => torchLit(1, chance) === 1)).toBe(true);
  });
});
