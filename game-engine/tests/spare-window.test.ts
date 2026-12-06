import { describe, expect, it } from 'vitest';
import { SpareWindow } from '../src/multiplayer/spare-window';

describe('SpareWindow', () => {
  it('has no spare before the first reading, then the reading', () => {
    const window = new SpareWindow(10);
    expect(window.spare).toBeNull();
    window.record(0, 0.5);
    expect(window.spare).toBe(0.5);
  });

  it('is the smallest margin over the last window or two, negative while waiting at the gate', () => {
    const window = new SpareWindow(10);
    for (let tick = 0; tick <= 20; tick++) window.record(tick, tick === 3 ? 4 : 6);
    expect(window.spare).toBe(6);
    window.record(21, -1.5);
    expect(window.spare).toBe(-1.5);
  });

  it('forgets readings older than two windows', () => {
    const window = new SpareWindow(10);
    window.record(0, 0);
    for (let tick = 1; tick <= 30; tick++) window.record(tick, 5);
    expect(window.spare).toBe(5);
  });

  it('moves every reading by the ticks the clock ran ahead of or behind real time', () => {
    const window = new SpareWindow(10);
    for (let tick = 0; tick <= 20; tick++) window.record(tick, 4);
    window.advanced(3);
    expect(window.spare).toBe(1);
    window.advanced(-0.5);
    expect(window.spare).toBe(1.5);
  });
});
