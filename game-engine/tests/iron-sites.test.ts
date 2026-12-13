import { describe, expect, it } from 'vitest';
import type { GameMap } from '../src/sim/game-map';
import { IRON_GROWTH_CONFIG, IRON_SITE_CONFIG } from '../src/sim/iron-sites';
import { tileInAnyCore } from '../src/sim/home-area';
import { MAPGEN_CONFIG, MapGenerator } from '../src/sim/map-generator';
import { ObjectKind } from '../src/sim/object-kind';
import { QuarrySites } from '../src/sim/quarry-sites';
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
  for (let seed = 1; seed <= 20; seed++) {
    describe(`seed ${seed} at 512 x 512`, () => {
      const layout = generator.generateLayout({ seed, width: 512, height: 512 });
      const world = generator.buildWorld(layout);
      const { map } = world;
      const iron = patchesOf(map, TileType.IronOre);

      it('has a few iron sites, each within its grown size', () => {
        expect(iron.length).toBeGreaterThanOrEqual(2);
        expect(iron.length).toBeLessThanOrEqual(IRON_SITE_CONFIG.maxSites);
        const tiles = (patches: Tile[][]): number => patches.reduce((sum, p) => sum + p.length, 0);
        const side = IRON_SITE_CONFIG.coreSize + 2 * IRON_GROWTH_CONFIG.growRadius;
        expect(tiles(iron)).toBeLessThanOrEqual(IRON_SITE_CONFIG.maxSites * side * side);
        for (const site of iron) expect(site.length).toBeLessThanOrEqual(side * side);
      });

      it('makes every site big enough to spot: at least a 5 x 5 core', () => {
        for (const site of iron) expect(site.length, `site at ${site[0].tx}, ${site[0].ty}`).toBeGreaterThanOrEqual(25);
      });

      it('gives every site room for an Iron mine', () => {
        for (const site of iron) {
          const fits = site.some(({ tx, ty }) => world.canPlace(ObjectKind.IronMine, tx, ty).ok);
          expect(fits, `site at ${site[0].tx}, ${site[0].ty}`).toBe(true);
        }
      });

      it('puts every site on low ground by the sea', () => {
        const near = (tx: number, ty: number, r: number, types: readonly TileType[]): boolean => {
          for (let y = ty - r; y <= ty + r; y++) {
            for (let x = tx - r; x <= tx + r; x++) if (types.includes(map.tileAt(x, y) as TileType)) return true;
          }
          return false;
        };
        const mountainNear = (tx: number, ty: number, base: number): boolean => {
          for (let y = ty - 2; y <= ty + 2; y++) {
            for (let x = tx - 2; x <= tx + 2; x++) {
              if (map.tileAt(x, y) === TileType.Rock && map.tileHeight(x, y) >= base) return true;
            }
          }
          return false;
        };
        for (const site of iron) {
          const where = `site at ${site[0].tx}, ${site[0].ty}`;
          const base = Math.min(...site.map((t) => map.tileHeight(t.tx, t.ty)));
          expect(site.some(({ tx, ty }) => near(tx, ty, IRON_SITE_CONFIG.ringWidth, [TileType.Sand, TileType.Water])), where).toBe(true);
          for (const { tx, ty } of site) {
            expect(mountainNear(tx, ty, base), where).toBe(false);
            const h = map.tileHeight(tx, ty);
            expect(h, where).toBeGreaterThan(MAPGEN_CONFIG.seaLevel + MAPGEN_CONFIG.sandBand);
            expect(h, where).toBeLessThanOrEqual(IRON_SITE_CONFIG.maxLowlandHeight + 0.5);
          }
        }
      });

      it('keeps iron ore out of every home core', () => {
        for (const site of iron) {
          for (const { tx, ty } of site) expect(tileInAnyCore(layout.homeAreas, tx, ty), `${tx}, ${ty}`).toBe(false);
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

describe('lowland iron sites', () => {
  it('never puts a core at sand height, even when its tiles count as grass', () => {
    // A 9 x 9 grid: a 3 x 3 grass core at (3, 3) with beach all round, every corner at 0.45, below the sand band.
    const width = 9;
    const height = 9;
    const heights = new Float32Array((width + 1) * (height + 1)).fill(MAPGEN_CONFIG.seaLevel + MAPGEN_CONFIG.sandBand - 0.05);
    const classify = (tx: number, ty: number): TileType =>
      tx >= 3 && tx < 6 && ty >= 3 && ty < 6 ? TileType.Grass : TileType.Sand;
    const sites = new QuarrySites(IRON_SITE_CONFIG, IRON_GROWTH_CONFIG).carve({ heights, width, height }, 1, classify);
    expect(sites).toEqual([]);
  });

  it('refuses a flat core with a slope rising right beside it', () => {
    // A 13 x 13 grid: a flat grass core at (4, 4) at height 1, beach to the south, and a bank rising to 2 along the north edge.
    const width = 13;
    const height = 13;
    const stride = width + 1;
    const heights = new Float32Array(stride * (height + 1)).fill(1);
    for (let cx = 0; cx < 2 * stride; cx++) heights[cx] = 2;
    const classify = (tx: number, ty: number): TileType => (ty >= 11 ? TileType.Sand : TileType.Grass);
    const sites = new QuarrySites(IRON_SITE_CONFIG, IRON_GROWTH_CONFIG).carve({ heights, width, height }, 1, classify);
    expect(sites).toEqual([]);
  });

  it('keeps its lowest core height above the sand band', () => {
    expect(IRON_SITE_CONFIG.minLowlandHeight).toBeGreaterThan(MAPGEN_CONFIG.seaLevel + MAPGEN_CONFIG.sandBand);
  });
});
