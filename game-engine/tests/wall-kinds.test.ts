import { describe, expect, it } from 'vitest';
import { Economy } from '../src/sim/economy';
import { autoFacing } from '../src/sim/facing';
import { ObjectKind } from '../src/sim/object-kind';
import { ResourceKind, resources } from '../src/sim/resource-kind';
import { standHeight } from '../src/sim/stand-height';
import { Technology } from '../src/sim/technology';
import { UnitKind } from '../src/sim/unit-kind';
import { bestWall, canRaiseWall, type WallKind } from '../src/sim/wall-kind';
import { WalkClass } from '../src/sim/walk-rules';
import type { World } from '../src/sim/world';
import type { CommandResult, WorldChange } from '../src/sim/world-command';
import { combatWorld, place, run, runUntil } from './combat-world';
import { knowWalls } from './know-walls';

const { ThinWall, LowWall, Wall, GreatWall } = ObjectKind;

/** Draws a wall of `kind` along row `ty`. */
function draw(world: World, kind: WallKind, x0: number, x1: number, ty: number): CommandResult {
  return world.apply({ type: 'placeWallLine', kind, fromTx: x0, fromTy: ty, toTx: x1, toTy: ty });
}

const stone = (world: World): number => world.economy.amount(ResourceKind.Stone);

describe('the steps of the wall', () => {
  it('lets every realm build thin and low walls, and the others only once researched', () => {
    const world = combatWorld(48);
    expect(draw(world, ThinWall, 2, 4, 2)).toMatchObject({ ok: true, placed: 3 });
    expect(draw(world, LowWall, 2, 4, 4)).toMatchObject({ ok: true, placed: 3 });
    expect(stone(world)).toBe(94); // half the price of the plain wall
    for (const kind of [Wall, GreatWall] as const) expect(draw(world, kind, 2, 4, 6)).toEqual({ ok: false, reason: 'NotResearched' });
    knowWalls(world);
    expect(draw(world, Wall, 2, 4, 6)).toMatchObject({ ok: true, placed: 3 });
    expect(draw(world, GreatWall, 2, 4, 8)).toMatchObject({ ok: true, placed: 3 });
  });

  it('unlocks the wall, then the great wall, by research', () => {
    const world = combatWorld(48);
    const keep = world.spawn(ObjectKind.Keep, 10, 10);
    const economy = world.economy as Economy;
    economy.add(ResourceKind.Wood, 200);
    economy.add(ResourceKind.Stone, 200);
    expect(world.apply({ type: 'upgradeKeep', objectId: keep.id }).ok).toBe(true);
    expect(world.apply({ type: 'research', technology: Technology.GreatWalls })).toEqual({ ok: false, reason: 'NeedsTechnology' });
    expect(world.apply({ type: 'research', technology: Technology.HighWalls }).ok).toBe(true);
    run(world, 300);
    expect(world.canPlace(Wall, 2, 2)).toEqual({ ok: true });
    expect(world.canPlace(GreatWall, 2, 2)).toEqual({ ok: false, reason: 'NotResearched' });
  });

  it('stands soldiers higher on every step', () => {
    const world = combatWorld();
    const heights = [LowWall, Wall, GreatWall].map((kind, i) => {
      world.spawn(kind, 4 + 2 * i, 4);
      return standHeight(world, 4 + 2 * i, 4);
    });
    expect(heights).toEqual([0.7, 1.2, 1.7]);
  });

  it('picks the best wall allowed', () => {
    expect(bestWall(() => false)).toBe(LowWall);
    expect(bestWall((kind) => kind !== GreatWall)).toBe(Wall);
    expect(bestWall(() => true)).toBe(GreatWall);
  });
});

describe('the thin wall', () => {
  it('is no walk: soldiers cannot climb it, stairs do not lean on it, and nobody walks through', () => {
    const world = combatWorld();
    world.spawn(ThinWall, 5, 5);
    expect(world.walkClass(5, 5)).toBe(WalkClass.Blocked);
    expect(world.canPlace(ObjectKind.Stairs, 5, 6)).toEqual({ ok: false, reason: 'NeedsWall' });
    world.spawn(LowWall, 6, 5);
    expect(world.canPlace(ObjectKind.Stairs, 6, 6)).toEqual({ ok: true });
  });

  it('closes a yard, diagonals included, and a gate opens it to its owner', () => {
    const world = combatWorld(16, () => false, 1, resources(0, 100, 0));
    expect(world.apply({ type: 'placeWallLine', kind: ThinWall, fromTx: 0, fromTy: 0, toTx: 15, toTy: 15 }).ok).toBe(true);
    const soldier = world.spawnUnit(0, UnitKind.Spearman, 10, 3);
    const order = { type: 'orderMove', unitIds: [soldier.id], tx: 3, ty: 10 } as const;
    world.apply(order);
    run(world, 300);
    const stopped = world.unitById(soldier.id)!;
    expect(stopped.tx).toBeGreaterThan(stopped.ty);
    const middle = world.objectAt(7, 7)!;
    world.apply({ type: 'demolish', objectId: middle.id });
    // A gate opens straight ahead, so the line turns a corner there.
    for (const [tx, ty] of [[8, 7], [6, 7]]) if (!world.objectAt(tx, ty)) place(world, ThinWall, tx, ty);
    place(world, ObjectKind.Gate, 7, 7);
    world.apply(order);
    runUntil(world, () => world.unitById(soldier.id)!.tx === 3 && world.unitById(soldier.id)!.ty === 10, 600);
  });

  it('turns a gate to pass through it', () => {
    expect(autoFacing(ObjectKind.Gate, 5, 5, (x, y) => (x === 4 && y === 5 ? ThinWall : undefined))).toBe('north');
  });
});

describe('drawing a better wall over a lower one', () => {
  it('raises it in place for the difference in price, with its soldiers on it', () => {
    const world = knowWalls(combatWorld());
    const low = place(world, LowWall, 5, 5);
    const soldier = world.spawnUnit(0, UnitKind.Archer, 5, 5);
    const before = stone(world);
    const changes: WorldChange[] = [];
    world.onChange((change) => changes.push(change));
    expect(world.previewWallLine(GreatWall, { tx: 5, ty: 5 }, { tx: 6, ty: 5 })).toMatchObject({ placeable: [true, true], placedCount: 2, cost: resources(0, 9, 0) });
    expect(draw(world, GreatWall, 5, 6, 5)).toEqual({ ok: true, placed: 2, repaired: 0, skipped: 0, unpaid: 0 });
    expect(stone(world)).toBe(before - 9);
    expect(world.objectAt(5, 5)).toMatchObject({ id: low.id, kind: GreatWall, owner: 0 });
    expect(world.buildingHitPoints(low.id)).toEqual({ current: 300, max: 300 });
    expect(changes.map((change) => change.type)).toEqual(['upgraded', 'added']);
    run(world, 5);
    expect(world.unitById(soldier.id)).toMatchObject({ tx: 5, ty: 5 });
  });

  it('charges for what a damaged wall had lost', () => {
    const world = knowWalls(combatWorld());
    const wall = place(world, Wall, 5, 5);
    (world as unknown as { structures: { damage(id: number, amount: number): void } }).structures.damage(wall.id, 75);
    expect(world.previewWallLine(GreatWall, { tx: 5, ty: 5 }, { tx: 5, ty: 5 }).cost).toEqual(resources(0, 4, 0));
  });

  it('never lowers a wall, raises a thin one, or raises before the research or beside an enemy', () => {
    const world = combatWorld();
    world.spawn(Wall, 5, 5);
    world.spawn(ThinWall, 5, 7);
    world.spawn(LowWall, 5, 9);
    expect(draw(world, LowWall, 5, 5, 5)).toEqual({ ok: false, reason: 'Occupied' });
    expect(draw(world, LowWall, 5, 5, 7)).toEqual({ ok: false, reason: 'Occupied' });
    expect(draw(world, Wall, 5, 5, 9)).toEqual({ ok: false, reason: 'NotResearched' });
    knowWalls(world);
    world.spawnUnit(1, UnitKind.Spearman, 9, 9);
    expect(draw(world, Wall, 5, 5, 9)).toEqual({ ok: false, reason: 'EnemyNearby' });
    expect(canRaiseWall(LowWall, GreatWall)).toBe(true);
    expect(canRaiseWall(ThinWall, GreatWall)).toBe(false);
  });
});
