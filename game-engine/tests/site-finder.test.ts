import { describe, expect, it, vi } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { readRealm } from '../src/ai/realm-snapshot';
import { SiteFinder } from '../src/ai/site-finder';
import { ObjectKind, OBJECT_KINDS } from '../src/sim/object-kind';
import type { TileCoord } from '../src/sim/tile-coord';
import type { World } from '../src/sim/world';
import { aiWorld } from './ai-world';
import { matchWorld, warSetup } from './match-world';

/** Places slot 1's Keep, Granary and Stockpile on the sites the finder offers; returns the Keep's site. */
function placeKeep(world: World, finder: SiteFinder): TileCoord {
  let keep: TileCoord | null = null;
  for (const kind of [ObjectKind.Keep, ObjectKind.Granary, ObjectKind.Stockpile]) {
    const site = finder.find(world, kind, readRealm(world, 1))!;
    expect(world.apply({ type: 'placeBuilding', kind, tx: site.tx, ty: site.ty }, 1).ok).toBe(true);
    finder.reset(kind);
    keep ??= site;
  }
  expect(world.openingOf(1)?.phase).toBe('playing');
  return keep!;
}

describe('SiteFinder', () => {
  it('finds a Keep site inside the home area that may be placed', () => {
    const world = aiWorld();
    const site = new SiteFinder(1, 7).find(world, ObjectKind.Keep, readRealm(world, 1))!;
    expect(site).not.toBeNull();
    expect(Math.abs(site.tx - 100)).toBeLessThanOrEqual(24);
    expect(Math.abs(site.ty - 100)).toBeLessThanOrEqual(24);
    expect(world.canPlace(ObjectKind.Keep, site.tx, site.ty, 1).ok).toBe(true);
  });

  it('puts a Woodcutter hut where enough trees stand in its woodcutter\'s reach, passing a lone tree by the Keep', () => {
    const world = aiWorld();
    const finder = new SiteFinder(1, 7);
    const keep = placeKeep(world, finder);
    world.spawn(ObjectKind.Tree, keep.tx - 2, keep.ty); // a lone tree right by the Keep
    const hut = finder.find(world, ObjectKind.WoodcutterHut, readRealm(world, 1))!;
    expect(hut).not.toBeNull();
    const { width, height, production } = OBJECT_KINDS[ObjectKind.WoodcutterHut];
    const r = production!.treeRadius!;
    let trees = 0;
    for (let ty = hut.ty - r; ty < hut.ty + height + r; ty++) {
      for (let tx = hut.tx - r; tx < hut.tx + width + r; tx++) {
        if (world.objectAt(tx, ty)?.kind === ObjectKind.Tree) trees++;
      }
    }
    expect(trees).toBeGreaterThanOrEqual(AI_CONFIG.hutMinTrees);
  });

  it('puts a Quarry on the quarry ground', () => {
    const world = aiWorld();
    const finder = new SiteFinder(1, 7);
    placeKeep(world, finder);
    const quarry = finder.find(world, ObjectKind.Quarry, readRealm(world, 1))!;
    expect(quarry).not.toBeNull();
    expect(quarry.tx).toBeGreaterThanOrEqual(112);
    expect(quarry.ty).toBeGreaterThanOrEqual(84);
    const { width, height } = OBJECT_KINDS[ObjectKind.Quarry];
    expect(quarry.tx + width - 1).toBeLessThanOrEqual(117);
    expect(quarry.ty + height - 1).toBeLessThanOrEqual(89);
  });

  it('continues in the next think when the budget runs out, without trying a tile twice', () => {
    const world = aiWorld();
    const tried: string[] = [];
    let calls = 0;
    vi.spyOn(world, 'canPlace').mockImplementation(() => {
      // Refuses the first 1000 calls so the search spans several thinks.
      return (calls++ < 1000 ? { ok: false, reason: 'Blocked' } : { ok: true }) as ReturnType<World['canPlace']>;
    });
    const spy = vi.mocked(world.canPlace);
    const finder = new SiteFinder(1, 7);
    const snapshot = readRealm(world, 1);
    expect(finder.find(world, ObjectKind.Keep, snapshot)).toBeNull();
    expect(spy.mock.calls.length).toBe(400);
    finder.newThink();
    expect(finder.find(world, ObjectKind.Keep, snapshot)).toBeNull();
    finder.newThink();
    const site = finder.find(world, ObjectKind.Keep, snapshot);
    expect(site).not.toBeNull();
    for (const [, tx, ty] of spy.mock.calls) tried.push(`${tx},${ty}`);
    expect(new Set(tried).size).toBe(tried.length);
    expect(tried.length).toBe(1001);
  });

  it('reports a kind exhausted when no ground for it exists', () => {
    const world = matchWorld(warSetup());
    const finder = new SiteFinder(1, 7);
    const snapshot = readRealm(world, 1);
    for (let i = 0; i < 100 && !finder.exhausted(ObjectKind.Quarry); i++) {
      expect(finder.find(world, ObjectKind.Quarry, snapshot)).toBeNull();
      finder.newThink();
    }
    expect(finder.exhausted(ObjectKind.Quarry)).toBe(true);
    expect(finder.exhausted(ObjectKind.Keep)).toBe(false);
  });

  it('reports a kind impossible when no tile of its ground lies in its search square', () => {
    const snapshotOf = (world: World): ReturnType<typeof readRealm> => readRealm(world, 1);
    const bare = matchWorld(warSetup());
    const finder = new SiteFinder(1, 7);
    expect(finder.impossible(bare, ObjectKind.Quarry, snapshotOf(bare))).toBe(true);
    expect(finder.impossible(bare, ObjectKind.IronMine, snapshotOf(bare))).toBe(true);
    expect(finder.impossible(bare, ObjectKind.WoodcutterHut, snapshotOf(bare))).toBe(false); // trees may grow back
    const world = aiWorld();
    const other = new SiteFinder(1, 7);
    expect(other.impossible(world, ObjectKind.Quarry, snapshotOf(world))).toBe(false);
    expect(other.impossible(world, ObjectKind.IronMine, snapshotOf(world))).toBe(false);
  });

  it('puts a Woodcutter hut by the most trees there are when no site has enough', () => {
    const world = matchWorld(warSetup());
    const finder = new SiteFinder(1, 7);
    placeKeep(world, finder);
    for (const tx of [116, 117, 118]) world.spawn(ObjectKind.Tree, tx, 100); // a sparse stand east of the Keep
    world.spawn(ObjectKind.Tree, 80, 100); // and a lone tree west of it
    let hut: TileCoord | null = null;
    for (let i = 0; i < 100 && hut === null && !finder.exhausted(ObjectKind.WoodcutterHut); i++) {
      finder.newThink();
      hut = finder.find(world, ObjectKind.WoodcutterHut, readRealm(world, 1));
    }
    expect(hut).not.toBeNull();
    const { width, height, production } = OBJECT_KINDS[ObjectKind.WoodcutterHut];
    const r = production!.treeRadius!;
    let trees = 0;
    for (let ty = hut!.ty - r; ty < hut!.ty + height + r; ty++) {
      for (let tx = hut!.tx - r; tx < hut!.tx + width + r; tx++) {
        if (world.objectAt(tx, ty)?.kind === ObjectKind.Tree) trees++;
      }
    }
    expect(trees).toBe(3);
    expect(world.canPlace(ObjectKind.WoodcutterHut, hut!.tx, hut!.ty, 1).ok).toBe(true);
  });

  it('stops a search at its share of the think\'s budget and leaves the rest to later searches', () => {
    const world = matchWorld(warSetup());
    const tileAt = vi.spyOn(world.map, 'tileAt');
    const finder = new SiteFinder(1, 7);
    const snapshot = readRealm(world, 1);
    finder.newThink();
    finder.share(3);
    expect(finder.find(world, ObjectKind.IronMine, snapshot)).toBeNull();
    expect(tileAt.mock.calls.length).toBe(AI_CONFIG.siteScansPerThink / 3);
    finder.share(2);
    expect(finder.find(world, ObjectKind.Quarry, snapshot)).toBeNull();
    expect(tileAt.mock.calls.length).toBe(AI_CONFIG.siteScansPerThink * 2 / 3);
  });

  it('gives the same sites for the same seed, and may start rings elsewhere for another', () => {
    const sitesFor = (seed: number): TileCoord[] => {
      const world = aiWorld();
      const finder = new SiteFinder(1, seed);
      const out: TileCoord[] = [];
      for (let i = 0; i < 6; i++) out.push(finder.find(world, ObjectKind.Keep, readRealm(world, 1))!);
      return out;
    };
    expect(sitesFor(3)).toEqual(sitesFor(3));
    const all = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => JSON.stringify(sitesFor(seed)));
    expect(new Set(all).size).toBeGreaterThan(1);
  });

  it('spreads a hopeless hut search over several thinks', () => {
    const world = matchWorld(warSetup());
    const finder = new SiteFinder(1, 7);
    const snapshot = readRealm(world, 1);
    let thinks = 0;
    while (!finder.exhausted(ObjectKind.WoodcutterHut)) {
      expect(finder.find(world, ObjectKind.WoodcutterHut, snapshot)).toBeNull();
      thinks++;
      finder.newThink();
      expect(thinks).toBeLessThan(100);
    }
    expect(thinks).toBeGreaterThan(3);
  });

  it('examines at most the scan cap per think when no ore exists', () => {
    const world = matchWorld(warSetup());
    const tileAt = vi.spyOn(world.map, 'tileAt');
    const finder = new SiteFinder(1, 7);
    const snapshot = readRealm(world, 1);
    let thinks = 0;
    while (!finder.exhausted(ObjectKind.IronMine)) {
      tileAt.mockClear();
      expect(finder.find(world, ObjectKind.IronMine, snapshot)).toBeNull();
      expect(tileAt.mock.calls.length).toBeLessThanOrEqual(1500);
      thinks++;
      finder.newThink();
      expect(thinks).toBeLessThan(100);
    }
    expect(thinks).toBeGreaterThan(3);
  });
});
