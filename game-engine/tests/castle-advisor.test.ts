import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { CastleAdvisor } from '../src/ai/castle-advisor';
import { readRealm } from '../src/ai/realm-snapshot';
import { WallRing } from '../src/ai/wall-ring';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { aiWorld } from './ai-world';
import { openSlot } from './match-world';

const HARD = AI_CONFIG.levels.hard;
// Slot 1's margin-2 ring is tx 90..101, ty 90..101 with its Gate at (95, 90); these perimeter tiles get a tree,
// each within a Woodcutter's reach of the hut at (95, 103).
const TREES: readonly (readonly [number, number])[] = [[90, 98], [94, 101], [98, 101], [101, 96]];

/**
 * `aiWorld` with slot 1 playing, trees on `TREES`, a Barracks, `attackMinSoldiers` Spearmen (so the advisor starts
 * building), a Quarry for the ring's stone and a Woodcutter hut that will clear the trees.
 */
function treeWorld(): World {
  const world = aiWorld();
  for (const [tx, ty] of TREES) world.spawn(ObjectKind.Tree, tx, ty);
  openSlot(world, 1);
  const buildings = [[ObjectKind.Barracks, 106, 92], [ObjectKind.Quarry, 113, 85], [ObjectKind.WoodcutterHut, 95, 103]];
  for (const [kind, tx, ty] of buildings as [ObjectKind, number, number][]) {
    const placed = world.apply({ type: 'placeBuilding', kind, tx, ty }, 1);
    expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
  }
  for (let i = 0; i < HARD.attackMinSoldiers; i++) world.spawnUnit(1, UnitKind.Spearman, 110 + i, 110);
  return world;
}

/** Runs `ticks` ticks, letting `advisor` plan and step for slot 1 every `HARD.thinkTicks`. */
function run(world: World, advisor: CastleAdvisor, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    if (world.tickCount % HARD.thinkTicks === 0) {
      const snapshot = readRealm(world, 1);
      advisor.plan(world, snapshot, HARD);
      const economy = world.economyOf(1)!;
      for (const command of advisor.commands(world, snapshot, economy, HARD, world.tickCount)) world.apply(command, 1);
    }
    world.tick();
  }
}

/** The ring's perimeter tiles that do not hold an own Wall, Gate or Tower. */
function gaps(world: World, ring: WallRing): string[] {
  return ring.tiles().filter((t) => !WallRing.ownPiece(world, 1, t.tx, t.ty)).map((t) => `${t.tx},${t.ty}`);
}

describe('CastleAdvisor', () => {
  it('walls every tile round the trees on its ring, then each tree tile once a woodcutter has cleared it', () => {
    const world = treeWorld();
    const advisor = new CastleAdvisor();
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
      run(world, advisor, HARD.thinkTicks);
      ring ??= advisor.reserved();
      if (ring === null) continue;
      const open = gaps(world, ring);
      onlyTrees ||= open.length > 0 && open.every(blocked) && ring.towers.every((t) => built(world, t.tx, t.ty));
    }
    expect(ring).not.toBeNull();
    expect([ring!.x0, ring!.y0, ring!.x1, ring!.y1]).toEqual([90, 90, 101, 101]);
    expect(onlyTrees).toBe(true);
    expect(gaps(world, ring!)).toEqual([]);
    expect(world.objectAt(ring!.gate.tx, ring!.gate.ty)?.kind).toBe(ObjectKind.Gate);
    expect(advisor.reserved()).toBe(ring);
  });
});

/** True when an own Tower stands with its footprint corner at (tx, ty). */
function built(world: World, tx: number, ty: number): boolean {
  const tower = world.objectAt(tx, ty);
  return tower?.kind === ObjectKind.Tower && tower.owner === 1 && tower.tx === tx && tower.ty === ty;
}
