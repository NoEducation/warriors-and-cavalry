import { describe, expect, it } from 'vitest';
import { TERRAIN_LIGHT_CONFIG, TerrainLight } from '../src/render/terrain-light';
import { GameMap } from '../src/sim/game-map';

/** A 40 x 40 map whose corner heights come from `height`. */
function lightOf(height: (cx: number, cy: number) => number): TerrainLight {
  const heights = new Float32Array(41 * 41).map((_, i) => height(i % 41, Math.floor(i / 41)));
  return new TerrainLight(new GameMap(40, 40, 1, heights, new Uint8Array(1600)));
}

describe('TerrainLight', () => {
  const open = lightOf(() => 2);
  const wall = lightOf((x) => (x >= 18 && x <= 20 ? 12 : 2));

  it('leaves open ground fully lit', () => {
    expect(open.sun(20, 20, 2)).toBe(1);
    expect(open.sky(20, 20, 2)).toBe(1);
  });

  it('casts a mountain shadow away from the sun, which shines from -x', () => {
    expect(wall.sun(23, 20, 2)).toBeCloseTo(TERRAIN_LIGHT_CONFIG.shadowFloor, 5);
    expect(wall.sun(14, 20, 2)).toBeGreaterThan(0.95);
    expect(wall.sun(38, 20, 2)).toBe(1);
  });

  it('softens the edge of a shadow', () => {
    const across = Array.from({ length: 60 }, (_, i) => wall.sun(22 + i * 0.25, 20, 2));
    expect(across.some((v) => v > 0.45 && v < 0.85)).toBe(true);
  });

  it('darkens the foot of a wall and leaves its top open', () => {
    expect(wall.sky(17, 20, 2)).toBeLessThan(0.8);
    expect(wall.sky(19, 20, 12)).toBe(1);
  });

  it('does not shade the deep seabed', () => {
    expect(wall.sun(23, 20, -5)).toBe(1);
    expect(wall.sky(17, 20, -5)).toBe(1);
  });
});
