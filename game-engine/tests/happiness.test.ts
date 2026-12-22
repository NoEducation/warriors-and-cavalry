import { describe, expect, it } from 'vitest';
import { Happiness } from '../src/sim/happiness';

describe('Happiness', () => {
  it('respects every arrival interval and keeps partial progress', () => {
    const h = new Happiness();
    h.arrived();
    for (let i = 0; i < 7; i++) h.tick();
    h.mourn(12);
    expect(h.remaining).toBe(100);
    expect([100, 99, 80, 79, 60, 59, 40, 39, 20, 19, 0].map(value => {
      h.change(value - h.value);
      return h.interval;
    })).toEqual([35, 50, 50, 75, 75, 125, 125, 150, 150, 150, 150]);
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

  it('loses little and keeps healing after a repeat death', () => {
    const h = new Happiness();
    h.mourn(1);
    for (let i = 0; i < 100; i++) h.tick();
    h.mourn(0, 2);
    expect(h.value).toBe(93);
    expect(h.deaths).toBe(3);
    expect(h.delay).toBe(50);
  });
});
