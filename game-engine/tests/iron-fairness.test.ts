import { describe, expect, it } from 'vitest';
import { MapGenerator } from '../src/sim/map-generator';
import { TileType } from '../src/sim/tiles';

const generator = new MapGenerator();

/** Tiles from a home-area centre beyond which iron counts as far away, for the report. */
const FAR = 160;

describe('iron ore fairness', () => {
  it('reports the distance from each home area to the nearest iron ore', () => {
    const all: number[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const { map, homeAreas } = generator.generateLayout({ seed, width: 512, height: 512 });
      const ore: { tx: number; ty: number }[] = [];
      for (let i = 0; i < map.tiles.length; i++) {
        if (map.tiles[i] === TileType.IronOre) ore.push({ tx: i % map.width, ty: Math.floor(i / map.width) });
      }
      const distances = homeAreas.map((area) =>
        ore.reduce((best, t) => Math.min(best, Math.max(Math.abs(t.tx - area.cx), Math.abs(t.ty - area.cy))), Infinity),
      );
      for (const nearest of distances) expect(nearest, `seed ${seed}`).toBeLessThan(Infinity);
      console.info(`seed ${seed}: ${distances.join(' ')}`);
      all.push(...distances);
    }
    const sorted = [...all].sort((a, b) => a - b);
    const far = all.filter((d) => d > FAR).length;
    console.info(
      `iron fairness: min ${sorted[0]}, median ${sorted[Math.floor(sorted.length / 2)]}, max ${sorted[sorted.length - 1]}, ` +
        `${far} of ${all.length} slots with no iron within ${FAR} tiles`,
    );
  }, 60_000);
});
