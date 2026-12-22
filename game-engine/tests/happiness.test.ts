import { describe, expect, it } from 'vitest';
import { Happiness } from '../src/sim/happiness';

describe('Happiness', () => {
  it('respects every arrival interval and keeps partial progress', () => {
    const h = new Happiness();
    h.arrived();
    for (let i = 0; i < 35; i++) h.tick();
    h.mourn(12);
    expect(h.remaining).toBe(125);
    expect([100, 99, 80, 79, 60, 59, 40, 39, 20, 19, 0].map(value => {
      h.change(value - h.value);
      return h.interval;
    })).toEqual([70, 100, 100, 150, 150, 250, 250, 400, 400, 600, 600]);
  });

  it('delays healing after deaths and pauses it while hungry', () => {
    const h = new Happiness();
    h.mourn(12);
    for (let i = 0; i < 189; i++) h.tick();
    expect(h.value).toBe(40);
    h.tick();
    expect(h.value).toBe(41);
    for (let i = 0; i < 50; i++) h.tick(true);
    expect(h.value).toBe(40);
    h.change(5);
    expect(h.value).toBe(45);
  });
});
