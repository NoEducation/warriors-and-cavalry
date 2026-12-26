import { describe, expect, it } from 'vitest';
import { encodeChart } from '../src/render/fog/chart-texture';
import { GameMap } from '../src/sim/game-map';
import { SKETCH_CONFIG, sketchChart } from '../src/sim/sketch-chart';
import { TileType } from '../src/sim/tiles';

const SIZE = 48;

function chartOf(tileAt: (x: number, y: number) => TileType): ReturnType<typeof sketchChart> {
  const tiles = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) tiles[y * SIZE + x] = tileAt(x, y);
  return sketchChart(new GameMap(SIZE, SIZE, 1, new Float32Array((SIZE + 1) ** 2), tiles));
}
const at = (x: number, y: number): number => y * SIZE + x;

describe('sketchChart', () => {
  it('measures the distance to a straight coast, positive on land and negative at sea', () => {
    const { coast } = chartOf((x) => (x < 24 ? TileType.Water : TileType.Grass));
    expect(coast[at(24, 20)]).toBeCloseTo(0.5);
    expect(coast[at(23, 20)]).toBeCloseTo(-0.5);
    expect(coast[at(29, 20)]).toBeCloseTo(5.5);
    expect(coast[at(18, 20)]).toBeCloseTo(-5.5);
    expect(coast[at(47, 20)]).toBe(SKETCH_CONFIG.maxDistance);
    expect(coast[at(0, 20)]).toBe(-SKETCH_CONFIG.maxDistance);
  });

  it('leaves out a pond and an islet, and charts maps that are all land or all sea', () => {
    const pond = chartOf((x, y) => (x > 22 && x < 25 && y > 22 && y < 25 ? TileType.Water : TileType.Grass));
    expect(Math.min(...pond.coast)).toBe(SKETCH_CONFIG.maxDistance);
    const islet = chartOf((x, y) => (x === 24 && y === 24 ? TileType.Sand : TileType.Water));
    expect(Math.max(...islet.coast)).toBe(-SKETCH_CONFIG.maxDistance);
  });

  it('tells mountains from lowland, but says nothing of mine ground', () => {
    const { rock } = chartOf((x) => (x > 30 ? TileType.Rock : x > 15 ? TileType.IronOre : TileType.Grass));
    expect(rock[at(42, 20)]).toBeCloseTo(1);
    expect(rock[at(20, 20)]).toBeCloseTo(0);
    expect(rock[at(4, 20)]).toBeCloseTo(0);
  });

  it('packs into bytes with the coast in the middle of the range', () => {
    const data = encodeChart({ width: 3, height: 1, coast: new Float32Array([-12, 0, 12]), rock: new Float32Array([0, 0.5, 1]) });
    expect([...data]).toEqual([0, 0, 128, 128, 255, 255]);
  });
});
