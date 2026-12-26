import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import type { UnitView } from '../src/sim/unit-view';
import { WalkClass } from '../src/sim/walk-rules';
import type { World } from '../src/sim/world';
import { combatWorld, place, run, runUntil } from './combat-world';

const unit = (world: World, id: number): UnitView | undefined => world.unitById(id);
const settled = (u: UnitView | undefined): boolean => !!u && u.stepTicks === 0 && u.pathIndex >= u.path.length;

/** A wall from (10, 4) to (10, 14) with stairs on its west side at (9, 9). */
function wallWithStairs(world: World): void {
  const line = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 10, fromTy: 4, toTx: 10, toTy: 14 });
  if (!line.ok) throw new Error('wall failed');
  place(world, ObjectKind.Stairs, 9, 9);
}

describe('orders', () => {
  it('walks a group to distinct tiles round the move target, then stands idle', () => {
    const world = combatWorld();
    const ids = [2, 3, 4].map((ty) => world.spawnUnit(0, UnitKind.Spearman, 2, ty).id);
    expect(world.apply({ type: 'orderMove', unitIds: ids, tx: 20, ty: 20 })).toEqual({ ok: true, ordered: 3 });
    runUntil(world, () => ids.every((id) => unit(world, id)?.order === 'idle' && settled(unit(world, id))), 400);
    const tiles = ids.map((id) => [unit(world, id)!.tx, unit(world, id)!.ty]);
    expect(tiles[0]).toEqual([20, 20]);
    expect(new Set(tiles.map(([x, y]) => `${x},${y}`)).size).toBe(3);
    for (const [x, y] of tiles) expect(Math.max(Math.abs(x - 20), Math.abs(y - 20))).toBeLessThanOrEqual(1);
  });

  it('spreads a group sent onto a wall top along the wall walk, not onto the ground beside it', () => {
    const world = combatWorld();
    wallWithStairs(world);
    const ids = [2, 3, 4, 5].map((ty) => world.spawnUnit(0, UnitKind.Archer, 2, ty).id);
    world.apply({ type: 'orderMove', unitIds: ids, tx: 10, ty: 8 });
    runUntil(world, () => ids.every((id) => unit(world, id)?.order === 'idle' && settled(unit(world, id))), 600);
    const tiles = ids.map((id) => [unit(world, id)!.tx, unit(world, id)!.ty]);
    for (const [x, y] of tiles) expect(world.walkClass(x, y)).toBe(WalkClass.Top);
    expect(new Set(tiles.map(([x, y]) => `${x},${y}`)).size).toBe(4);
  });

  it('sends an Archer up the stairs onto a wall top, where it stays', () => {
    const world = combatWorld();
    wallWithStairs(world);
    const archer = world.spawnUnit(0, UnitKind.Archer, 2, 9).id;
    world.apply({ type: 'orderMove', unitIds: [archer], tx: 10, ty: 6 });
    runUntil(world, () => unit(world, archer)?.order === 'idle', 400);
    expect([unit(world, archer)!.tx, unit(world, archer)!.ty]).toEqual([10, 6]);
    expect(world.walkClass(10, 6)).toBe(WalkClass.Top);
    run(world, 200);
    expect([unit(world, archer)!.tx, unit(world, archer)!.ty]).toEqual([10, 6]);
  });

  it('has a Spearman ordered to attack walk up to a raider and kill it in 6 strikes, then stand idle', () => {
    const world = combatWorld();
    const spearman = world.spawnUnit(0, UnitKind.Spearman, 5, 5).id;
    const raider = world.spawnUnit(RAIDERS, UnitKind.Spearman, 12, 5).id;
    expect(world.apply({ type: 'orderAttack', unitIds: [spearman], targetUnitId: raider })).toEqual({ ok: true, ordered: 1 });
    let strikes = 0;
    let last = -1;
    runUntil(world, () => {
      const s = unit(world, spearman)!;
      if (s.lastStrikeTick !== last) [strikes, last] = [strikes + 1, s.lastStrikeTick];
      return unit(world, raider) === undefined;
    }, 600);
    expect(strikes).toBe(6);
    run(world, 1); // the dead raider is removed at the end of its tick; the next tick the Spearman stands down
    expect(unit(world, spearman)).toMatchObject({ order: 'idle', target: null });
  });

  it('has an idle Archer on a wall shoot a raider 8 tiles off without leaving the wall; a raider Spearman cannot reach it', () => {
    const world = combatWorld();
    wallWithStairs(world);
    const archer = world.spawnUnit(0, UnitKind.Archer, 10, 8).id;
    const raider = world.spawnUnit(RAIDERS, UnitKind.Spearman, 18, 8).id;
    runUntil(world, () => unit(world, raider) === undefined, 600);
    expect(unit(world, archer)).toMatchObject({ tx: 10, ty: 8, hitPoints: 35 });
  });

  it('has a Spearman on a wall ordered to attack a raider below walk down and fight it', () => {
    const world = combatWorld();
    wallWithStairs(world);
    const spearman = world.spawnUnit(0, UnitKind.Spearman, 10, 6).id;
    const raider = world.spawnUnit(RAIDERS, UnitKind.Spearman, 11, 6).id; // at the foot of the wall
    world.apply({ type: 'orderAttack', unitIds: [spearman], targetUnitId: raider });
    run(world, 5);
    expect(unit(world, spearman)?.order).toBe('attack');
    runUntil(world, () => unit(world, raider) === undefined || unit(world, spearman) === undefined, 800);
  });

  it('skips duplicate and dead ids, refuses raider ids, and fails when no living player unit is left', () => {
    const world = combatWorld();
    const a = world.spawnUnit(0, UnitKind.Spearman, 2, 2).id;
    const r = world.spawnUnit(RAIDERS, UnitKind.Spearman, 30, 30).id;
    expect(world.apply({ type: 'orderMove', unitIds: [a, a, 99], tx: 8, ty: 8 })).toEqual({ ok: true, ordered: 1 });
    expect(world.apply({ type: 'orderMove', unitIds: [a, r], tx: 9, ty: 9 })).toEqual({ ok: false, reason: 'NotYours' });
    expect(unit(world, r)).toMatchObject({ order: 'idle', moveTx: 30 });
    expect(unit(world, a)).toMatchObject({ order: 'move', moveTx: 8 });
    expect(world.apply({ type: 'orderMove', unitIds: [99], tx: 8, ty: 8 })).toEqual({ ok: false, reason: 'NoUnits' });
    expect(world.apply({ type: 'orderAttack', unitIds: [a], targetUnitId: a })).toEqual({ ok: false, reason: 'UnknownUnit' });
    expect(world.apply({ type: 'orderMove', unitIds: [a], tx: 1.5, ty: 8 })).toEqual({ ok: false, reason: 'UnknownCommand' });
    expect(world.apply({ type: 'orderMove', unitIds: 'x' as unknown as number[], tx: 1, ty: 8 })).toEqual({
      ok: false,
      reason: 'UnknownCommand',
    });
    expect(world.apply({ type: 'orderMove', unitIds: [a], tx: 40, ty: 8 })).toEqual({ ok: false, reason: 'OutOfBounds' });
  });
});

describe('the Knight', () => {
  it('beats a Spearman one on one, with most of its hit points left', () => {
    const world = combatWorld();
    const knight = world.spawnUnit(0, UnitKind.Knight, 5, 5).id;
    const spearman = world.spawnUnit(RAIDERS, UnitKind.Spearman, 6, 5).id;
    world.apply({ type: 'orderAttack', unitIds: [knight], targetUnitId: spearman });
    runUntil(world, () => unit(world, spearman) === undefined, 400);
    expect(unit(world, knight)?.hitPoints).toBeGreaterThanOrEqual(180 - 60);
  });
});
