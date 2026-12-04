// Places deer herds and wolf packs on a new map from its seed: how many by the amount of grass, where by seeded draws.
import { ANIMAL_KINDS, AnimalKind } from './animal-kind';
import { type HomeArea, tileInAnyCore } from './home-area';
import { hash2 } from './rng';
import { TileType } from './tiles';
import { WILDLIFE_CONFIG } from './wildlife-config';
import type { World } from './world';

/** Rings of tiles around a group centre that members may stand on, nearest first. */
const MEMBER_RINGS = [1, 2] as const;

interface Centre {
  readonly tx: number;
  readonly ty: number;
}

/** What one placement run shares between its groups. */
interface PlaceRun {
  readonly world: World;
  readonly seed: number;
  readonly centres: Centre[];
  /** Tile indices (ty * width + tx) already holding an animal. */
  readonly taken: Set<number>;
  /** Areas whose clear cores get no animal. */
  readonly homeAreas: readonly HomeArea[];
  /** The next attempt number `k`; runs on across groups so no draw repeats. */
  nextAttempt: number;
}

export class WildlifePlacer {
  /**
   * Spawns herds, then packs, on `world`, outside the clear cores of `homeAreas`. Does nothing on a map with too
   * little grass. Call once while generating a world.
   */
  public place(world: World, homeAreas: readonly HomeArea[] = []): void {
    const c = WILDLIFE_CONFIG;
    const { map } = world;
    let grass = 0;
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        if (map.tileAt(tx, ty) === TileType.Grass) grass++;
      }
    }
    if (grass < c.minGrassForGroup) return;
    const run: PlaceRun = { world, seed: (map.seed ^ c.seedSalt) | 0, centres: [], taken: new Set(), homeAreas, nextAttempt: 0 };
    const herds = Math.max(1, Math.floor(grass / c.grassPerDeerHerd));
    const packs = Math.max(1, Math.floor(grass / c.grassPerWolfPack));
    for (let i = 0; i < herds; i++) this.placeGroup(run, AnimalKind.Deer);
    for (let i = 0; i < packs; i++) this.placeGroup(run, AnimalKind.Wolf);
  }

  /** Tries up to `placeAttemptsPerGroup` spots for one group; skips the group when none fits. */
  private placeGroup(run: PlaceRun, kind: AnimalKind): void {
    const c = WILDLIFE_CONFIG;
    const { world, seed, centres } = run;
    const { map } = world;
    for (let attempt = 0; attempt < c.placeAttemptsPerGroup; attempt++) {
      const k = run.nextAttempt++;
      const tx = Math.floor(hash2(seed, k, 1) * map.width);
      const ty = Math.floor(hash2(seed, k, 2) * map.height);
      if (map.tileAt(tx, ty) !== TileType.Grass || world.objectAt(tx, ty)) continue;
      if (tileInAnyCore(run.homeAreas, tx, ty)) continue;
      if (centres.some((o) => Math.max(Math.abs(o.tx - tx), Math.abs(o.ty - ty)) < c.groupSpacing)) continue;
      const info = ANIMAL_KINDS[kind];
      const size = info.minGroup + Math.floor(hash2(seed, k, 3) * (info.maxGroup - info.minGroup + 1));
      centres.push({ tx, ty });
      const leader = world.spawnAnimal(kind, tx, ty);
      run.taken.add(ty * map.width + tx);
      this.spawnMembers(run, kind, leader.id, { tx, ty }, size - 1, hash2(seed, k, 4));
      return;
    }
  }

  /** Spawns up to `count` followers on the first free Grass or Sand tiles in the rings around `centre`. */
  private spawnMembers(run: PlaceRun, kind: AnimalKind, groupId: number, centre: Centre, count: number, startDraw: number): void {
    const { world, taken } = run;
    const { map } = world;
    let left = count;
    for (const radius of MEMBER_RINGS) {
      const ring = ringTiles(centre, radius);
      const start = Math.floor(startDraw * ring.length);
      for (let i = 0; i < ring.length && left > 0; i++) {
        const tile = ring[(start + i) % ring.length];
        const type = map.tileAt(tile.tx, tile.ty);
        if (type !== TileType.Grass && type !== TileType.Sand) continue;
        const index = tile.ty * map.width + tile.tx;
        if (taken.has(index) || world.objectAt(tile.tx, tile.ty)) continue;
        if (tileInAnyCore(run.homeAreas, tile.tx, tile.ty)) continue;
        taken.add(index);
        world.spawnAnimal(kind, tile.tx, tile.ty, groupId);
        left--;
      }
    }
  }
}

/** The tiles at Chebyshev distance `radius` from `centre`, clockwise from the top-left corner. */
function ringTiles(centre: Centre, radius: number): Centre[] {
  const { tx, ty } = centre;
  const tiles: Centre[] = [];
  for (let x = -radius; x < radius; x++) tiles.push({ tx: tx + x, ty: ty - radius });
  for (let y = -radius; y < radius; y++) tiles.push({ tx: tx + radius, ty: ty + y });
  for (let x = radius; x > -radius; x--) tiles.push({ tx: tx + x, ty: ty + radius });
  for (let y = radius; y > -radius; y--) tiles.push({ tx: tx - radius, ty: ty + y });
  return tiles;
}
