import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { POPULATION_CONFIG } from '../src/sim/population-config';
import { RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import type { UnitView } from '../src/sim/unit-view';
import { WalkClass } from '../src/sim/walk-rules';
import type { World } from '../src/sim/world';
import { combatWorld, place, run, runUntil } from './combat-world';
import { knowWalls } from './know-walls';

const unit = (world: World, id: number): UnitView | undefined => world.unitById(id);
const at = (world: World, id: number): number[] => [unit(world, id)!.tx, unit(world, id)!.ty];

/** Orders `id` to (tx, ty) and runs until it stands there idle. */
function walkTo(world: World, id: number, tx: number, ty: number): void {
  const result = world.apply({ type: 'orderMove', unitIds: [id], tx, ty });
  if (!result.ok) throw new Error(`order failed: ${result.reason}`);
  runUntil(world, () => unit(world, id)?.order === 'idle', 800);
}

describe('lookouts: towers and the keep roof', () => {
  it('tells tower tiles as lookouts, keep tiles as its roof, and the two behind its door', () => {
    const world = combatWorld();
    place(world, ObjectKind.Tower, 10, 10);
    world.spawn(ObjectKind.Keep, 20, 20);
    expect(world.walkClass(11, 11)).toBe(WalkClass.Lookout);
    expect([20, 21, 22, 23].map((tx) => world.walkClass(tx, 23))).toEqual([WalkClass.KeepRoof, WalkClass.KeepDoor, WalkClass.KeepDoor, WalkClass.KeepRoof]);
    expect(world.walkClass(22, 22)).toBe(WalkClass.KeepRoof);
    expect(world.isWalkable(11, 11)).toBe(false);
  });

  it('prevents climbing a tower straight from the ground, with no stairs', () => {
    const world = combatWorld();
    place(world, ObjectKind.Tower, 10, 10);
    const archer = world.spawnUnit(0, UnitKind.Archer, 4, 10).id;
    world.apply({ type: 'orderMove', unitIds: [archer], tx: 10, ty: 10 });
    run(world, 200);
    expect(world.walkClass(unit(world, archer)!.tx, unit(world, archer)!.ty)).toBe(WalkClass.Ground);
  });

  it('lets a soldier climb onto a wall through the tower beside it', () => {
    const world = combatWorld();
    place(world, ObjectKind.Tower, 10, 10);
    const line = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 12, fromTy: 10, toTx: 16, toTy: 10 });
    if (!line.ok) throw new Error('wall failed');
    const archer = world.spawnUnit(0, UnitKind.Archer, 4, 10).id;
    place(world, ObjectKind.Stairs, 9, 10);
    walkTo(world, archer, 15, 10);
    expect(at(world, archer)).toEqual([15, 10]);
  });

  it('lets a soldier climb onto the roof of a keep standing alone, and come down again', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const archer = world.spawnUnit(0, UnitKind.Archer, 4, 4).id;
    walkTo(world, archer, 12, 12);
    expect(at(world, archer)).toEqual([12, 12]);
    walkTo(world, archer, 4, 4);
    expect(at(world, archer)).toEqual([4, 4]);
  });

  it('goes into and out of the keep only by its door in the middle of the south side', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const archer = world.spawnUnit(0, UnitKind.Archer, 11, 6).id; // on the north side, away from the door
    const crossed: string[] = [];
    let last = at(world, archer);
    const watch = (tx: number, ty: number): void => {
      const result = world.apply({ type: 'orderMove', unitIds: [archer], tx, ty });
      if (!result.ok) throw new Error(`order failed: ${result.reason}`);
      runUntil(world, () => {
        const now = at(world, archer);
        const inKeep = ([x, y]: number[]): boolean => world.objectAt(x, y)?.kind === ObjectKind.Keep;
        if (inKeep(last) !== inKeep(now)) crossed.push(`${last}>${now}`);
        last = now;
        return unit(world, archer)?.order === 'idle';
      }, 800);
      expect(at(world, archer)).toEqual([tx, ty]);
    };
    watch(11, 10);
    watch(11, 6);
    expect(crossed).toHaveLength(2);
    expect(['11,14>11,13', '12,14>12,13']).toContain(crossed[0]);
    expect(['11,13>11,14', '12,13>12,14']).toContain(crossed[1]);
  });

  it('does not let soldiers onto the keep from a wall beside it, nor spread a group from the roof onto that wall', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    for (let tx = 14; tx < 18; tx++) world.spawn(ObjectKind.Wall, tx, 11);
    const archer = world.spawnUnit(0, UnitKind.Archer, 16, 11).id; // on the wall, with no stairs down
    world.apply({ type: 'orderMove', unitIds: [archer], tx: 12, ty: 11 });
    run(world, 100);
    expect(at(world, archer)).toEqual([16, 11]);
    const group = Array.from({ length: 14 }, (_, i) => world.spawnUnit(0, UnitKind.Archer, 2, 2 + i).id);
    for (const { tx, ty } of world.moveSpots(group, 13, 11)) expect(world.objectAt(tx, ty)?.kind).toBe(ObjectKind.Keep);
  });

  it('spreads a group over the keep roof, one per tile, and all of them get there', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const ids = Array.from({ length: 6 }, (_, i) => world.spawnUnit(0, UnitKind.Archer, 4, 4 + i).id);
    world.apply({ type: 'orderMove', unitIds: ids, tx: 12, ty: 12 });
    runUntil(world, () => ids.every((id) => unit(world, id)?.order === 'idle'), 800);
    expect(new Set(ids.map((id) => at(world, id).join())).size).toBe(6);
    for (const id of ids) expect(world.objectAt(unit(world, id)!.tx, unit(world, id)!.ty)?.kind).toBe(ObjectKind.Keep);
  });

  it.each([UnitKind.MountedKnight, UnitKind.LightCavalry])('keeps horsemen off the keep roof (kind %i)', (kind) => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const rider = world.spawnUnit(0, kind, 4, 4).id;
    world.apply({ type: 'orderMove', unitIds: [rider], tx: 12, ty: 12 });
    run(world, 300);
    expect(world.walkClass(unit(world, rider)!.tx, unit(world, rider)!.ty)).toBe(WalkClass.Ground);
  });

  it('walks round the keep, not over its roof, to the ground on its other side', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const archer = world.spawnUnit(0, UnitKind.Archer, 9, 12).id;
    world.apply({ type: 'orderMove', unitIds: [archer], tx: 15, ty: 12 });
    runUntil(world, () => {
      expect(world.walkClass(unit(world, archer)!.tx, unit(world, archer)!.ty)).toBe(WalkClass.Ground);
      return unit(world, archer)!.order === 'idle';
    }, 400);
    expect(at(world, archer)).toEqual([15, 12]);
  });

  it('tells beforehand the tiles a move order gives a group', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const ids = Array.from({ length: 4 }, (_, i) => world.spawnUnit(0, UnitKind.Archer, 4, 4 + i).id);
    const spots = world.moveSpots(ids, 12, 12);
    world.apply({ type: 'orderMove', unitIds: ids, tx: 12, ty: 12 });
    expect(spots).toEqual(ids.map((id) => ({ unitId: id, tx: unit(world, id)!.moveTx, ty: unit(world, id)!.moveTy })));
  });

  it('gives an Archer on a tower 12 more tiles of reach, and on a wall 8 more', () => {
    const world = combatWorld(64);
    place(world, ObjectKind.Tower, 10, 10);
    const line = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 10, fromTy: 50, toTx: 12, toTy: 50 });
    if (!line.ok) throw new Error('wall failed');
    const onTower = world.spawnUnit(0, UnitKind.Archer, 10, 10).id;
    const onWall = world.spawnUnit(0, UnitKind.Archer, 10, 50).id;
    const onGround = world.spawnUnit(0, UnitKind.Archer, 50, 20).id;
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 34, 10); // 24 from the tower archer
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 31, 50); // 21 from the wall archer
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 50, 33); // 13 from the ground archer
    run(world, 1);
    expect(unit(world, onTower)!.lastStrikeTick).toBeGreaterThanOrEqual(0);
    expect(unit(world, onWall)!.lastStrikeTick).toBe(-1);
    expect(unit(world, onGround)!.lastStrikeTick).toBe(-1);
  });

  it('lets an Archer on a wall strike 20 tiles away', () => {
    const world = knowWalls(combatWorld());
    const line = world.apply({ type: 'placeWallLine', kind: ObjectKind.Wall, fromTx: 10, fromTy: 30, toTx: 12, toTy: 30 });
    if (!line.ok) throw new Error('wall failed');
    const onWall = world.spawnUnit(0, UnitKind.Archer, 10, 30).id;
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 30, 30);
    run(world, 1);
    expect(unit(world, onWall)!.lastStrikeTick).toBeGreaterThanOrEqual(0);
  });

  it('takes a soldier a while to climb a tower: the step from stairs onto it lasts climbStepTicks', () => {
    const world = combatWorld();
    place(world, ObjectKind.Tower, 10, 10);
    place(world, ObjectKind.Stairs, 9, 10);
    const archer = world.spawnUnit(0, UnitKind.Archer, 7, 10).id;
    world.apply({ type: 'orderMove', unitIds: [archer], tx: 10, ty: 10 });
    runUntil(world, () => unit(world, archer)!.nextTx === 10 && unit(world, archer)!.stepTicks > 0, 200);
    expect(unit(world, archer)!.stepTicks).toBe(POPULATION_CONFIG.climbStepTicks);
  });
});

describe('spreading on the wall walk', () => {
  it('sends a second archer to a free wall tile instead of the one an archer already holds', () => {
    const world = combatWorld();
    const line = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 10, fromTy: 4, toTx: 10, toTy: 14 });
    if (!line.ok) throw new Error('wall failed');
    place(world, ObjectKind.Stairs, 9, 9);
    const first = world.spawnUnit(0, UnitKind.Archer, 2, 9).id;
    walkTo(world, first, 10, 6);
    const second = world.spawnUnit(0, UnitKind.Archer, 2, 10).id;
    world.apply({ type: 'orderMove', unitIds: [second], tx: 10, ty: 6 });
    const s = unit(world, second)!;
    expect([s.moveTx, s.moveTy]).not.toEqual([10, 6]);
    expect(s.moveTx).toBe(10);
    expect(Math.abs(s.moveTy - 6)).toBe(1);
  });

  it('spreads a group along a long wall run, one per tile', () => {
    const world = combatWorld();
    const line = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 10, fromTy: 2, toTx: 10, toTy: 28 });
    if (!line.ok) throw new Error('wall failed');
    const ids = Array.from({ length: 12 }, (_, i) => world.spawnUnit(0, UnitKind.Archer, 2, 2 + i).id);
    world.apply({ type: 'orderMove', unitIds: ids, tx: 10, ty: 15 });
    const tiles = ids.map((id) => `${unit(world, id)!.moveTx},${unit(world, id)!.moveTy}`);
    expect(new Set(tiles).size).toBe(12);
    expect(ids.every((id) => unit(world, id)!.moveTx === 10)).toBe(true);
  });
});

describe('climbing walls through a gate', () => {
  it('lets a soldier climb onto a wall from the gate in it, with no stairs', () => {
    const world = combatWorld();
    for (let ty = 2; ty < 20; ty++) world.spawn(ty === 15 ? ObjectKind.Gate : ObjectKind.Wall, 16, ty);
    const archer = world.spawnUnit(0, UnitKind.Archer, 4, 15).id;
    walkTo(world, archer, 16, 8);
    expect(at(world, archer)).toEqual([16, 8]);
    expect(world.walkClass(16, 8)).toBe(WalkClass.Top);
  });

  it('still lets a soldier walk through the gate on the ground', () => {
    const world = combatWorld();
    for (let ty = 2; ty < 20; ty++) world.spawn(ty === 15 ? ObjectKind.Gate : ObjectKind.Wall, 16, ty);
    const archer = world.spawnUnit(0, UnitKind.Archer, 4, 15).id;
    walkTo(world, archer, 24, 15);
    expect(at(world, archer)).toEqual([24, 15]);
  });
});
