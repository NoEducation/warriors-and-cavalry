import { describe, expect, it } from 'vitest';
import type { GameMap } from '../src/sim/game-map';
import { IRON_GROWTH_CONFIG, IRON_SITE_CONFIG } from '../src/sim/iron-sites';
import { MapGenerator } from '../src/sim/map-generator';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';

const generator = new MapGenerator();

interface Tile {
  readonly tx: number;
  readonly ty: number;
}

/** Every 4-connected patch of `type` tiles, in row-major order of its first tile. */
function patchesOf(map: GameMap, type: TileType): Tile[][] {
  const seen = new Uint8Array(map.width * map.height);
  const patches: Tile[][] = [];
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || map.tiles[i] !== type) continue;
    const patch: Tile[] = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length > 0) {
      const j = stack.pop()!;
      const tx = j % map.width;
      const ty = Math.floor(j / map.width);
      patch.push({ tx, ty });
      for (const [x, y] of [[tx - 1, ty], [tx + 1, ty], [tx, ty - 1], [tx, ty + 1]]) {
        const k = y * map.width + x;
        if (map.tileAt(x, y) === type && !seen[k]) {
          seen[k] = 1;
          stack.push(k);
        }
      }
    }
    patches.push(patch);
  }
  return patches;
}

describe('iron ore sites', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    describe(`seed ${seed} at 512 x 512`, () => {
      const world = generator.generate({ seed, width: 512, height: 512 });
      const { map } = world;
      const iron = patchesOf(map, TileType.IronOre);
      const quarry = patchesOf(map, TileType.Quarry);

      it('has a few iron sites, fewer and smaller than the quarry sites', () => {
        expect(iron.length).toBeGreaterThanOrEqual(2);
        expect(iron.length).toBeLessThanOrEqual(IRON_SITE_CONFIG.maxSites);
        expect(iron.length).toBeLessThan(quarry.length);
        const tiles = (patches: Tile[][]): number => patches.reduce((sum, p) => sum + p.length, 0);
        expect(tiles(iron)).toBeLessThan(tiles(quarry) / 2);
        const side = IRON_SITE_CONFIG.coreSize + 2 * IRON_GROWTH_CONFIG.growRadius;
        for (const site of iron) expect(site.length).toBeLessThanOrEqual(side * side);
      });

      it('gives every site room for an Iron mine', () => {
        for (const site of iron) {
          const fits = site.some(({ tx, ty }) => world.canPlace(ObjectKind.IronMine, tx, ty).ok);
          expect(fits, `site at ${site[0].tx}, ${site[0].ty}`).toBe(true);
        }
      });

      it('puts every site at the foot of a mountain', () => {
        for (const site of iron) {
          const base = Math.min(...site.map((t) => map.tileHeight(t.tx, t.ty)));
          const nearMountain = site.some(({ tx, ty }) => {
            for (let y = ty - 2; y <= ty + 2; y++) {
              for (let x = tx - 2; x <= tx + 2; x++) {
                if (map.tileAt(x, y) === TileType.Rock && map.tileHeight(x, y) >= base + 1) return true;
              }
            }
            return false;
          });
          expect(nearMountain, `site at ${site[0].tx}, ${site[0].ty}`).toBe(true);
        }
      });

      it('keeps iron ore apart from quarry ground and free of trees', () => {
        for (const site of iron) {
          for (const { tx, ty } of site) {
            expect(world.objectAt(tx, ty)).toBeUndefined();
            for (let y = ty - 1; y <= ty + 1; y++) {
              for (let x = tx - 1; x <= tx + 1; x++) expect(map.tileAt(x, y)).not.toBe(TileType.Quarry);
            }
          }
        }
      });
    });
  }
});
