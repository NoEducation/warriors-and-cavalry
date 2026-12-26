import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { CastleAdvisor } from '../src/ai/castle-advisor';
import { ownPiece } from '../src/ai/castle-pieces';
import { type BuildRequest, Builder } from '../src/ai/builder';
import { readRealm } from '../src/ai/realm-snapshot';
import { SiteFinder } from '../src/ai/site-finder';
import { hutDistance } from '../src/ai/tree-gaps';
import { TreeTally } from '../src/ai/tree-tally';
import { WallRing } from '../src/ai/wall-ring';
import { Footprint } from '../src/sim/footprint';
import type { MapObject } from '../src/sim/map-object';
import { ObjectKind } from '../src/sim/object-kind';
import type { TileCoord } from '../src/sim/tile-coord';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { aiWorld, keepReachesBorder } from './ai-world';
import { openSlot } from './match-world';

const HARD = AI_CONFIG.levels.hard;
// Slot 1's margin-2 ring is tx 90..97, ty 90..97 with its Gate at (93, 90); these perimeter tiles get a tree,
// each within a Woodcutter's reach of the hut at (95, 103).
const TREES: readonly (readonly [number, number])[] = [[90, 96], [93, 97], [95, 97], [97, 96]];

/**
 * `aiWorld` with slot 1 playing, trees on `TREES`, a Barracks, `attackMinSoldiers` Spearmen (so the advisor starts
 * building), a Quarry for the ring's stone and, when `hut`, a Woodcutter hut at (95, 103) that will clear the trees.
 */
function treeWorld(hut = true): World {
  const world = aiWorld();
  for (const [tx, ty] of TREES) world.spawn(ObjectKind.Tree, tx, ty);
  openSlot(world, 1);
  const buildings = [[ObjectKind.Barracks, 106, 92], [ObjectKind.Quarry, 113, 85]];
  if (hut) buildings.push([ObjectKind.WoodcutterHut, 95, 103]);
  for (const [kind, tx, ty] of buildings as [ObjectKind, number, number][]) {
    const placed = world.apply({ type: 'placeBuilding', kind, tx, ty }, 1);
    expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
  }
  for (let i = 0; i < HARD.attackMinSoldiers; i++) world.spawnUnit(1, UnitKind.Spearman, 110 + i, 110);
  return world;
}

/** A castle advisor with the builder it asks for clearing huts, thinking for slot 1 as the brain does. */
class CastleMind {
  public readonly advisor = new CastleAdvisor();
  /** Every clearing hut request made, with the tick it was made at. */
  public readonly asked: { tick: number; request: BuildRequest }[] = [];
  private readonly finder = new SiteFinder(1, 7);
  private readonly builder = new Builder(this.finder);

  /** Runs `ticks` ticks, planning, asking for a clearing hut and stepping every `HARD.thinkTicks`. */
  public run(world: World, ticks: number): void {
    for (let i = 0; i < ticks; i++) {
      if (world.tickCount % HARD.thinkTicks === 0) this.think(world);
      world.tick();
    }
  }

  /** One think: the brain's castle part, placing the clearing hut through the builder. */
  public think(world: World): void {
    const snapshot = readRealm(world, 1);
    this.advisor.plan(world, snapshot, HARD);
    this.finder.newThink(this.advisor.reserved());
    const economy = world.economyOf(1)!;
    const request = this.advisor.clearingRequest(world, snapshot);
    if (request !== null) this.asked.push({ tick: world.tickCount, request });
    const placed = this.builder.place(world, snapshot, request === null ? [] : [request], economy, HARD);
    const castle = this.advisor.commands(world, snapshot, economy, HARD, world.tickCount);
    for (const command of [...placed, ...castle]) world.apply(command, 1);
  }
}

/** True when a Woodcutter hut at (tx, ty) reaches tile `t` (the preferred grove distance from its footprint). */
function reaches(tx: number, ty: number, t: TileCoord): boolean {
  const r = TreeTally.reach(tx, ty, 2, 2, AI_CONFIG.hutGroveRadius);
  return t.tx >= r.x0 && t.tx <= r.x1 && t.ty >= r.y0 && t.ty <= r.y1;
}

/** Slot 1's Woodcutter huts. */
function huts(world: World): MapObject[] {
  return [...world.objects()].filter((o) => o.owner === 1 && o.kind === ObjectKind.WoodcutterHut);
}

/** The ring's perimeter tiles that do not hold an own Wall, Gate or Tower. */
function gaps(world: World, ring: WallRing): string[] {
  return ring.tiles().filter((t) => !ownPiece(world, 1, t.tx, t.ty)).map((t) => `${t.tx},${t.ty}`);
}

describe('CastleAdvisor', () => {
  it('walls every tile round the trees on its ring, then each tree tile once a woodcutter has cleared it', () => {
    const world = treeWorld();
    const mind = new CastleMind();
    const advisor = mind.advisor;
    const treeTiles = TREES.map(([tx, ty]) => `${tx},${ty}`);
    const blocked = (tile: string): boolean => {
      const [tx, ty] = tile.split(',').map(Number) as [number, number];
      const kind = world.objectAt(tx, ty)?.kind;
      return treeTiles.includes(tile) && (kind === ObjectKind.Tree || kind === ObjectKind.Stump);
    };
    // Every think until the ring closes: was there one at which only standing trees and stumps were left open?
    let onlyTrees = false;
    let ring: WallRing | null = null;
    while (world.tickCount < 6000 && (ring === null || gaps(world, ring).length > 0)) {
      mind.run(world, HARD.thinkTicks);
      ring ??= advisor.reserved()?.ring ?? null;
      if (ring === null) continue;
      const open = gaps(world, ring);
      onlyTrees ||= open.length > 0 && open.every(blocked) && ring.towers.every((t) => built(world, t.tx, t.ty));
    }
    expect(ring).not.toBeNull();
    expect([ring!.x0, ring!.y0, ring!.x1, ring!.y1]).toEqual([90, 90, 97, 97]);
    expect(onlyTrees).toBe(true);
    expect(gaps(world, ring!)).toEqual([]);
    expect(world.objectAt(ring!.gate.tx, ring!.gate.ty)?.kind).toBe(ObjectKind.Gate);
    expect(advisor.reserved()!.ring).toBe(ring);
  });

  it('waits out an enemy beside its ring instead of giving the ring up', () => {
    const world = treeWorld();
    const mind = new CastleMind();
    const enemy = world.spawnUnit(0, UnitKind.Spearman, 93, 88);
    for (let i = 0; i < AI_CONFIG.giveUpTries + 2; i++) mind.think(world);
    const ring = mind.advisor.reserved()?.ring ?? null;
    expect(ring).not.toBeNull();
    expect(gaps(world, ring!)).toHaveLength(ring!.tiles().length);
    world['army']['byId'].delete(enemy.id);
    mind.think(world);
    expect(gaps(world, ring!).length).toBeLessThan(ring!.tiles().length);
  });

  it('asks the builder for a Woodcutter hut by a tree gap no hut stands by, outside the ring, only once', () => {
    const world = treeWorld(false);
    const mind = new CastleMind();
    while (world.tickCount < 3000 && mind.asked.length === 0) mind.run(world, HARD.thinkTicks);
    expect(mind.asked.length).toBe(1);
    const { request } = mind.asked[0]!;
    expect(request.kind).toBe(ObjectKind.WoodcutterHut);
    expect(TREES.map(([tx, ty]) => `${tx},${ty}`)).toContain(`${request.near!.tx},${request.near!.ty}`);
    const placed = huts(world);
    expect(placed.length).toBe(1);
    const ring = mind.advisor.reserved()!.ring;
    expect(reaches(placed[0]!.tx, placed[0]!.ty, request.near!)).toBe(true);
    expect(hutDistance(placed[0]!.tx, placed[0]!.ty, request.near!)).toBeLessThanOrEqual(AI_CONFIG.clearingHutReach);
    for (const tile of Footprint.of(ObjectKind.WoodcutterHut, placed[0]!.tx, placed[0]!.ty).tiles()) {
      expect(ring.keepsClear(tile.tx, tile.ty)).toBe(false);
    }
    expect(keepReachesBorder(world, 1)).toBe(true);
    mind.run(world, HARD.thinkTicks * 5);
    expect(mind.asked.length).toBe(1);
  });

  it('closes its ring once the hut it asked for has felled the trees on it', () => {
    const world = treeWorld(false);
    const mind = new CastleMind();
    let ring: WallRing | null = null;
    while (world.tickCount < 8000 && (ring === null || gaps(world, ring).length > 0)) {
      mind.run(world, 100);
      ring ??= mind.advisor.reserved()?.ring ?? null;
    }
    expect(ring).not.toBeNull();
    expect(gaps(world, ring!)).toEqual([]);
    expect(mind.asked.length).toBeGreaterThan(0);
    expect(huts(world).length).toBeLessThanOrEqual(TREES.length);
  });
});

/** True when an own Tower stands with its footprint corner at (tx, ty). */
function built(world: World, tx: number, ty: number): boolean {
  const tower = world.objectAt(tx, ty);
  return tower?.kind === ObjectKind.Tower && tower.owner === 1 && tower.tx === tx && tower.ty === ty;
}
