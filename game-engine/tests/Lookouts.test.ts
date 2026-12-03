import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/ObjectKind';
import { Side, UnitKind } from '../src/sim/UnitKind';
import type { UnitView } from '../src/sim/UnitView';
import { WalkClass } from '../src/sim/walkRules';
import type { World } from '../src/sim/World';
import { combatWorld, place, run, runUntil } from './combatWorld';

const unit = (world: World, id: number): UnitView | undefined => world.unitById(id);
const at = (world: World, id: number): number[] => [unit(world, id)!.tx, unit(world, id)!.ty];

/** Orders `id` to (tx, ty) and runs until it stands there idle. */
function walkTo(world: World, id: number, tx: number, ty: number): void {
  const result = world.apply({ type: 'orderMove', unitIds: [id], tx, ty });
  if (!result.ok) throw new Error(`order failed: ${result.reason}`);
  runUntil(world, () => unit(world, id)?.order === 'idle', 800);
}

describe('lookouts: towers and the keep roof', () => {
  it('tells tower and keep tiles as lookouts', () => {
    const world = combatWorld();
    place(world, ObjectKind.Tower, 10, 10);
    world.spawn(ObjectKind.Keep, 20, 20);
    expect(world.walkClass(11, 11)).toBe(WalkClass.Lookout);
    expect(world.walkClass(22, 23)).toBe(WalkClass.Lookout);
    expect(world.isWalkable(11, 11)).toBe(false);
  });

  it('lets a soldier climb a tower straight from the ground, with no stairs', () => {
    const world = combatWorld();
    place(world, ObjectKind.Tower, 10, 10);
    const archer = world.spawnUnit(Side.Player, UnitKind.Archer, 4, 10).id;
    walkTo(world, archer, 10, 10);
    expect(at(world, archer)).toEqual([10, 10]);
  });

  it('lets a soldier climb onto a wall through the tower beside it', () => {
    const world = combatWorld();
    place(world, ObjectKind.Tower, 10, 10);
    const line = world.apply({ type: 'placeWallLine', fromTx: 12, fromTy: 10, toTx: 16, toTy: 10 });
    if (!line.ok) throw new Error('wall failed');
    const archer = world.spawnUnit(Side.Player, UnitKind.Archer, 4, 10).id;
    walkTo(world, archer, 15, 10);
    expect(at(world, archer)).toEqual([15, 10]);
  });

  it('lets a soldier climb onto the keep roof', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const archer = world.spawnUnit(Side.Player, UnitKind.Archer, 4, 4).id;
    walkTo(world, archer, 12, 12);
    expect(at(world, archer)).toEqual([12, 12]);
  });

  it('gives an Archer on a tower 3 more tiles of reach, 1 more than on a wall', () => {
    const world = combatWorld();
    place(world, ObjectKind.Tower, 10, 10);
    const line = world.apply({ type: 'placeWallLine', fromTx: 10, fromTy: 20, toTx: 12, toTy: 20 });
    if (!line.ok) throw new Error('wall failed');
    const onTower = world.spawnUnit(Side.Player, UnitKind.Archer, 10, 10).id;
    const onWall = world.spawnUnit(Side.Player, UnitKind.Archer, 10, 20).id;
    const onGround = world.spawnUnit(Side.Player, UnitKind.Archer, 2, 2).id;
    world.spawnUnit(Side.Raider, UnitKind.Spearman, 19, 10); // 9 from the tower archer
    world.spawnUnit(Side.Raider, UnitKind.Spearman, 19, 20); // 9 from the wall archer
    world.spawnUnit(Side.Raider, UnitKind.Spearman, 2, 11); // 9 from the ground archer
    run(world, 1);
    expect(unit(world, onTower)!.lastStrikeTick).toBeGreaterThanOrEqual(0);
    expect(unit(world, onWall)!.lastStrikeTick).toBe(-1);
    expect(unit(world, onGround)!.lastStrikeTick).toBe(-1);
  });
});

describe('spreading on the wall walk', () => {
  it('sends a second archer to a free wall tile instead of the one an archer already holds', () => {
    const world = combatWorld();
    const line = world.apply({ type: 'placeWallLine', fromTx: 10, fromTy: 4, toTx: 10, toTy: 14 });
    if (!line.ok) throw new Error('wall failed');
    place(world, ObjectKind.Stairs, 9, 9);
    const first = world.spawnUnit(Side.Player, UnitKind.Archer, 2, 9).id;
    walkTo(world, first, 10, 6);
    const second = world.spawnUnit(Side.Player, UnitKind.Archer, 2, 10).id;
    world.apply({ type: 'orderMove', unitIds: [second], tx: 10, ty: 6 });
    const s = unit(world, second)!;
    expect([s.moveTx, s.moveTy]).not.toEqual([10, 6]);
    expect(s.moveTx).toBe(10);
    expect(Math.abs(s.moveTy - 6)).toBe(1);
  });

  it('spreads a group along a long wall run, one per tile', () => {
    const world = combatWorld();
    const line = world.apply({ type: 'placeWallLine', fromTx: 10, fromTy: 2, toTx: 10, toTy: 28 });
    if (!line.ok) throw new Error('wall failed');
    const ids = Array.from({ length: 12 }, (_, i) => world.spawnUnit(Side.Player, UnitKind.Archer, 2, 2 + i).id);
    world.apply({ type: 'orderMove', unitIds: ids, tx: 10, ty: 15 });
    const tiles = ids.map((id) => `${unit(world, id)!.moveTx},${unit(world, id)!.moveTy}`);
    expect(new Set(tiles).size).toBe(12);
    expect(ids.every((id) => unit(world, id)!.moveTx === 10)).toBe(true);
  });
});
