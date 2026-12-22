import { describe, expect, it } from 'vitest';
import { EVEN_GROUND_CONFIG, evenGround, unevenGround } from '../src/sim/even-ground';
import { MapGenerator } from '../src/sim/map-generator';
import { TileType } from '../src/sim/tiles';

describe('evenGround', () => {
  it('keeps the seabed and the beach as they are', () => {
    for (const hill of [-6, -1, 0, 0.3, EVEN_GROUND_CONFIG.beachTop]) expect(evenGround(hill)).toBe(hill);
  });

  it('keeps the plain within its rise up to the foot of the mountains', () => {
    const { beachTop, plainRise, footHeight } = EVEN_GROUND_CONFIG;
    expect(evenGround(footHeight)).toBeLessThan(beachTop + plainRise);
    expect(evenGround(footHeight) - evenGround(2)).toBeLessThan(0.2);
  });

  it('never falls as the noise rises, and reaches full height in the mountains', () => {
    for (let hill = -1; hill < 9; hill += 0.05) expect(evenGround(hill + 0.05)).toBeGreaterThan(evenGround(hill));
    for (const hill of [EVEN_GROUND_CONFIG.fullHeight, 8]) expect(evenGround(hill)).toBeCloseTo(hill);
  });

  for (const seed of [1, 2, 3]) {
    it(`seed ${seed} at 512 x 512: nine in ten grass tiles are nearly level`, () => {
      const { map } = new MapGenerator().generateLayout({ seed, width: 512, height: 512 });
      let grass = 0;
      let level = 0;
      for (let ty = 0; ty < map.height; ty++) {
        for (let tx = 0; tx < map.width; tx++) {
          if (map.tileAt(tx, ty) !== TileType.Grass) continue;
          grass++;
          const h = [map.heightAt(tx, ty), map.heightAt(tx + 1, ty), map.heightAt(tx, ty + 1), map.heightAt(tx + 1, ty + 1)];
          if (Math.max(...h) - Math.min(...h) < 0.2) level++;
        }
      }
      expect(level / grass).toBeGreaterThan(0.9);
    });
  }

  it('can be undone', () => {
    for (let hill = -3; hill <= 12; hill += 0.05) expect(Math.abs(unevenGround(evenGround(hill)) - hill)).toBeLessThan(0.002);
  });
});
