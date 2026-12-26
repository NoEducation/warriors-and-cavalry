import { describe, expect, it } from 'vitest';
import { ECONOMY_CONFIG } from '../src/sim/economy';
import type { MapObject } from '../src/sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import type { PeasantView } from '../src/sim/peasant-view';
import { ResourceKind } from '../src/sim/resource-kind';
import type { World } from '../src/sim/world';
import { matchWorld, openSlot, playingWorld } from './match-world';

const { Wood, Stone } = ResourceKind;

/** Places `kind` at (tx, ty) as `slot`; throws when it fails. */
function place(world: World, kind: ObjectKind, tx: number, ty: number, slot: number): MapObject {
  const result = world.apply({ type: 'placeBuilding', kind, tx, ty }, slot);
  if (!result.ok) throw new Error(`placement failed: ${result.reason}`);
  return result.object;
}

/** A playing world with slot 1's opening ended too. */
function twoSlotWorld(): World {
  const world = playingWorld();
  openSlot(world, 1);
  return world;
}

/** Ticks `world` until `done` holds, at most `max` times. */
function tickUntil(world: World, done: () => boolean, max = 3000): void {
  for (let i = 0; i < max && !done(); i++) world.tick();
}

const woodcutterOf = (world: World, hutId: number): PeasantView | undefined =>
  [...world.peasants()].find((p) => p.workplaceId === hutId);

describe('Realms', () => {
  it('slot 1 pays from its own economy', () => {
    const world = twoSlotWorld();
    const ownBefore = world.economyOf(1)!.amount(Wood);
    const homeBefore = world.economy.amount(Wood);
    place(world, ObjectKind.Hovel, 100, 104, 1);
    expect(ownBefore - world.economyOf(1)!.amount(Wood)).toBe(OBJECT_KINDS[ObjectKind.Hovel].cost[Wood]);
    expect(world.economy.amount(Wood)).toBe(homeBefore);
  });

  it('storage capacity counts per slot', () => {
    const world = twoSlotWorld();
    expect(world.economyOf(1)!.capacity(Wood)).toBeGreaterThan(ECONOMY_CONFIG.baseCapacity[Wood]);
    expect(world.economy.capacity(Wood)).toBe(playingWorld().economy.capacity(Wood));
  });

  it("slot 1's woodcutter delivers to slot 1", () => {
    const world = twoSlotWorld();
    for (const [tx, ty] of [[104, 104], [105, 104], [104, 105]]) world.spawn(ObjectKind.Tree, tx, ty);
    place(world, ObjectKind.WoodcutterHut, 100, 102, 1);
    const own = world.economyOf(1)!.amount(Wood);
    const home = world.economy.amount(Wood);
    tickUntil(world, () => world.economyOf(1)!.amount(Wood) > own);
    expect(world.economyOf(1)!.amount(Wood)).toBeGreaterThan(own);
    expect(world.economy.amount(Wood)).toBe(home);
  });

  it("slot 1's peasants spawn at slot 1's Keep and belong to slot 1", () => {
    const world = twoSlotWorld();
    place(world, ObjectKind.WoodcutterHut, 100, 102, 1);
    world.tick();
    const near = [...world.peasants()].filter(
      (p) => p.owner === 1 && Math.abs(p.tx - 94) <= 6 && Math.abs(p.ty - 94) <= 6,
    );
    expect(near.length).toBeGreaterThan(0);
  });

  it('peasant ids are unique across slots', () => {
    const world = twoSlotWorld();
    place(world, ObjectKind.WoodcutterHut, 30, 34, 0);
    place(world, ObjectKind.WoodcutterHut, 100, 102, 1);
    world.tick();
    const ids = [...world.peasants()].map((p) => p.id);
    expect(ids.length).toBe(2);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('peasants are listed in ascending id across every slot', () => {
    const world = twoSlotWorld();
    place(world, ObjectKind.WoodcutterHut, 30, 34, 0);
    world.tick();
    place(world, ObjectKind.WoodcutterHut, 100, 102, 1);
    world.tick();
    place(world, ObjectKind.WoodcutterHut, 34, 34, 0);
    for (let i = 0; i < 70; i++) world.tick();
    const peasants = [...world.peasants()];
    const ids = peasants.map((p) => p.id);
    expect(ids.length).toBe(3);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(peasants.map((p) => p.owner)).toEqual([0, 1, 0]);
  });

  it("a tree claimed by one slot's woodcutter is not claimed by another's", () => {
    const world = twoSlotWorld();
    const tree = world.spawn(ObjectKind.Tree, 65, 65);
    const hut0 = place(world, ObjectKind.WoodcutterHut, 61, 64, 0);
    const hut1 = place(world, ObjectKind.WoodcutterHut, 67, 64, 1);
    const claimed = (): boolean =>
      woodcutterOf(world, hut0.id)?.treeId != null || woodcutterOf(world, hut1.id)?.treeId != null;
    tickUntil(world, claimed);
    expect(claimed()).toBe(true);
    const a = woodcutterOf(world, hut0.id)!;
    const b = woodcutterOf(world, hut1.id)!;
    expect([a.owner, b.owner]).toEqual([0, 1]);
    const [holder, other] = a.treeId != null ? [a, b] : [b, a];
    // The other woodcutter has tried to pick once it has reached its hut (no longer walking to work).
    tickUntil(world, () => other.state !== 'toWork');
    expect(other.state).not.toBe('toWork');
    expect(holder.treeId).toBe(tree.id);
    expect(other.treeId).toBeNull();
  });

  it('slot 1 wall line pays from slot 1', () => {
    const world = twoSlotWorld();
    const own = world.economyOf(1)!.amount(Stone);
    const home = world.economy.amount(Stone);
    const result = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 88, fromTy: 100, toTx: 92, toTy: 100 }, 1);
    expect(result.ok).toBe(true);
    if (!result.ok || !('placed' in result)) throw new Error('wall line failed');
    expect(result.placed).toBeGreaterThan(0);
    expect(world.objectAt(88, 100)?.owner).toBe(1);
    expect(world.objectAt(92, 100)?.owner).toBe(1);
    expect(world.economyOf(1)!.amount(Stone)).toBeLessThan(own);
    expect(world.economy.amount(Stone)).toBe(home);
  });

  it('a world without a match keeps one realm', () => {
    const world = matchWorld(null);
    expect(world.economyOf(0)).not.toBeNull();
    expect(world.economyOf(1)).toBeNull();
  });
});
