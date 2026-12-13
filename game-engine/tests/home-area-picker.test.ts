import { describe, expect, it } from 'vitest';
import type { GameMap } from '../src/sim/game-map';
import { tileInCore } from '../src/sim/home-area';
import { HOME_AREA_CONFIG } from '../src/sim/home-area-config';
import { HomeAreaPicker } from '../src/sim/home-area-picker';
import { MapGenerator } from '../src/sim/map-generator';
import { TileType } from '../src/sim/tiles';

const generator = new MapGenerator();
const picker = new HomeAreaPicker();

describe('HomeAreaPicker', () => {
  for (let seed = 1; seed <= 12; seed++) {
    it(`seed ${seed} at 512 x 512: every slot on clear flat grass, far apart`, () => {
      const { map } = generator.generateLayout({ seed, width: 512, height: 512 });
      const areas = picker.pick(map);
      expect(areas.length).toBeGreaterThanOrEqual(1);
      expect(areas.length).toBeLessThanOrEqual(4);
      areas.forEach((area, i) => {
        expect(area.slot).toBe(i);
        expect(area.radius).toBe(48);
      });
      for (let i = 0; i < areas.length; i++) {
        for (let j = i + 1; j < areas.length; j++) {
          const dx = areas[i].cx - areas[j].cx;
          const dy = areas[i].cy - areas[j].cy;
          expect(dx * dx + dy * dy).toBeGreaterThanOrEqual(160 * 160);
        }
      }
      for (const area of areas) expect(coreIsClearFlatGrass(map, area.cx, area.cy)).toBe(true);
      expect(picker.pick(map)).toEqual(areas);
    });
  }

  for (let seed = 1; seed <= 12; seed++) {
    it(`seed ${seed} at 512 x 512: slots 0 and 1 start in opposite corners`, () => {
      const { map } = generator.generateLayout({ seed, width: 512, height: 512 });
      const [a, b] = picker.pick(map);
      expect(b).toBeDefined();
      // Opposite quarters of the map on both axes: one north-west and one south-east, or north-east and south-west.
      const half = 256;
      expect(a.cx < half).not.toBe(b.cx < half);
      expect(a.cy < half).not.toBe(b.cy < half);
      // Across the island from each other: at least half the map apart (the corners themselves are sea).
      expect((a.cx - b.cx) ** 2 + (a.cy - b.cy) ** 2).toBeGreaterThanOrEqual(half * half);
    });
  }
});

/** Every core tile is Grass and the core's corner heights span at most 0.9. */
function coreIsClearFlatGrass(map: GameMap, cx: number, cy: number): boolean {
  const r = HOME_AREA_CONFIG.coreRadius;
  const area = { slot: 0, cx, cy, radius: 48 };
  let min = Infinity;
  let max = -Infinity;
  for (let ty = cy - r; ty <= cy + r; ty++) {
    for (let tx = cx - r; tx <= cx + r; tx++) {
      if (!tileInCore(area, tx, ty)) continue;
      if (map.tileAt(tx, ty) !== TileType.Grass) return false;
      for (const [x, y] of [[tx, ty], [tx + 1, ty], [tx, ty + 1], [tx + 1, ty + 1]]) {
        const h = map.heightAt(x, y);
        min = Math.min(min, h);
        max = Math.max(max, h);
      }
    }
  }
  return max - min <= 0.9 + 1e-5;
}
