import { describe, expect, it } from 'vitest';
import { shoreDistances } from '../src/render/shore-distance';
import { GameMap } from '../src/sim/game-map';

function map(size: number, height: (cx: number, cy: number) => number): GameMap {
  const heights = Float32Array.from({ length: (size + 1) ** 2 }, (_, i) => height(i % (size + 1), Math.floor(i / (size + 1))));
  return new GameMap(size, size, 1, heights, new Uint8Array(size * size));
}

describe('shoreDistances', () => {
  it('measures from the point where the ground meets the sea, not from the corner', () => {
    // The ground falls from 1 to -3 between corners 0 and 1: the waterline is a quarter of the way.
    const distances = shoreDistances(map(4, (cx) => 1 - 4 * cx), 0, 12);
    expect([...distances.slice(0, 5)]).toEqual([0, 0.75, 1.75, 2.75, 3.75]);
  });

  it('spreads from an island in every direction, close to the true distance', () => {
    const size = 20;
    const distances = shoreDistances(map(size, (cx, cy) => (cx === 10 && cy === 10 ? 0 : -1)), 0, 50);
    for (let cy = 0; cy <= size; cy++) {
      for (let cx = 0; cx <= size; cx++) {
        const exact = Math.hypot(cx - 10, cy - 10);
        const measured = distances[cy * (size + 1) + cx];
        expect(measured).toBeGreaterThanOrEqual(exact - 1e-4);
        expect(measured).toBeLessThanOrEqual(exact * 1.09 + 1e-4);
      }
    }
  });

  it('stops at the farthest distance asked for, also without any land', () => {
    expect([...shoreDistances(map(4, () => -2), 0, 5)]).toEqual(new Array(25).fill(5));
    expect(Math.max(...shoreDistances(map(30, (cx) => -cx), 0, 5))).toBe(5);
  });

  it('is 0 on land', () => {
    expect([...shoreDistances(map(3, () => 1), 0, 5)]).toEqual(new Array(16).fill(0));
  });
});
