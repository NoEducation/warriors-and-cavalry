import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { ownerWalkClass } from '../src/sim/owner-walk-class';
import { UnitKind } from '../src/sim/unit-kind';
import { WalkClass } from '../src/sim/walk-rules';
import type { World } from '../src/sim/world';
import { run, runUntil } from './combat-world';
import { warWorld } from './match-world';

/** Slot 1's wall: pieces (105..107, 108) and (109..110, 108), a Gate at (108, 108), a Tower at (111, 108). */
interface Castle {
  readonly gate: number;
  readonly tower: number;
  readonly stairs: number | null;
}

function placeAs(world: World, slot: number, kind: ObjectKind, tx: number, ty: number): number {
  const result = world.apply({ type: 'placeBuilding', kind, tx, ty }, slot);
  if (!result.ok || !('object' in result)) throw new Error(`placement failed: ${result.ok ? '' : result.reason}`);
  return result.object.id;
}

/** Builds slot 1's wall run; with `withStairs`, Stairs at (109, 109) lead up onto it. */
function castle(world: World, withStairs = true): Castle {
  for (const [from, to] of [[105, 107], [109, 110]]) {
    const r = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: from, fromTy: 108, toTx: to, toTy: 108 }, 1);
    if (!r.ok) throw new Error(`wall failed: ${r.reason}`);
  }
  const gate = placeAs(world, 1, ObjectKind.Gate, 108, 108);
  const tower = placeAs(world, 1, ObjectKind.Tower, 111, 108);
  const stairs = withStairs ? placeAs(world, 1, ObjectKind.Stairs, 109, 109) : null;
  return { gate, tower, stairs };
}

function order(world: World, unitId: number, tx: number, ty: number): void {
  const r = world.apply({ type: 'orderMove', unitIds: [unitId], tx, ty }, 0);
  if (!r.ok) throw new Error(`order failed: ${r.reason}`);
}

describe('ownerWalkClass', () => {
  it('a gate lets only its owner through', () => {
    const world = warWorld();
    castle(world);
    expect(ownerWalkClass(world, 1)(108, 108)).toBe(WalkClass.Stairs);
    expect(ownerWalkClass(world, 0)(108, 108)).toBe(WalkClass.Blocked);
  });

  it('stairs serve every player', () => {
    const world = warWorld();
    castle(world);
    expect(ownerWalkClass(world, 0)(109, 109)).toBe(WalkClass.Stairs);
    expect(ownerWalkClass(world, 1)(109, 109)).toBe(WalkClass.Stairs);
  });

  it('an enemy tower is a wall top, an enemy keep is closed', () => {
    const world = warWorld();
    castle(world);
    for (const [tx, ty] of [[111, 108], [112, 109]]) {
      expect(ownerWalkClass(world, 0)(tx, ty)).toBe(WalkClass.Top);
      expect(ownerWalkClass(world, 1)(tx, ty)).toBe(WalkClass.Lookout);
    }
    expect(ownerWalkClass(world, 0)(93, 93)).toBe(WalkClass.Blocked);
    expect(ownerWalkClass(world, 1)(93, 93)).toBe(WalkClass.KeepRoof);
    expect(ownerWalkClass(world, 0)(93, 95)).toBe(WalkClass.Blocked);
    expect(ownerWalkClass(world, 1)(93, 95)).toBe(WalkClass.KeepDoor);
  });

  it('enemy soldiers climb enemy stairs onto the wall walk', () => {
    const world = warWorld();
    castle(world);
    const unit = world.spawnUnit(0, UnitKind.Spearman, 109, 114);
    order(world, unit.id, 110, 108);
    runUntil(world, () => unit.tx === 110 && unit.ty === 108, 300);
  });

  it('an enemy tower is reached along the walls, not from the ground', () => {
    const world = warWorld();
    castle(world);
    const unit = world.spawnUnit(0, UnitKind.Spearman, 109, 114);
    order(world, unit.id, 111, 108);
    runUntil(world, () => unit.tx === 111 && unit.ty === 108, 300);
    const walk = unit.path.map(({ tx, ty }) => `${tx},${ty}`);
    expect(walk).toContain('109,109');

    const bare = warWorld();
    castle(bare, false);
    const stranded = bare.spawnUnit(0, UnitKind.Spearman, 109, 114);
    order(bare, stranded.id, 111, 108);
    run(bare, 300);
    expect(bare.objectAt(stranded.tx, stranded.ty)?.kind).not.toBe(ObjectKind.Tower);
    expect(stranded.order).toBe('idle');
  });

  it('raiders walk as before', () => {
    const world = warWorld();
    castle(world);
    const raiders = ownerWalkClass(world, RAIDERS);
    for (let ty = 0; ty < world.map.height; ty++) {
      for (let tx = 0; tx < world.map.width; tx++) {
        const gate = world.objectAt(tx, ty)?.kind === ObjectKind.Gate;
        expect(raiders(tx, ty)).toBe(gate ? WalkClass.Blocked : world.walkClass(tx, ty));
      }
    }
  });

  it("a slot 0 spearman ordered to a tile behind slot 1's gate does not walk through it", () => {
    const world = warWorld();
    // A closed ring around (105..109, 99..103): wall on its edge, one Gate on the south side.
    for (const [fx, fy, tx, ty] of [[104, 98, 110, 98], [110, 99, 110, 104], [104, 104, 106, 104], [108, 104, 109, 104], [104, 99, 104, 103]]) {
      const r = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: fx, fromTy: fy, toTx: tx, toTy: ty }, 1);
      if (!r.ok) throw new Error(`wall failed: ${r.reason}`);
    }
    placeAs(world, 1, ObjectKind.Gate, 107, 104);
    const unit = world.spawnUnit(0, UnitKind.Spearman, 107, 107);
    order(world, unit.id, 107, 101);
    for (let i = 0; i < 300; i++) {
      world.tick();
      expect(unit.tx > 104 && unit.tx < 110 && unit.ty > 98 && unit.ty < 104).toBe(false);
    }
  });
});
