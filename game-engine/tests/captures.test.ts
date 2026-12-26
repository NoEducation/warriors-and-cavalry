import { describe, expect, it } from 'vitest';
import { FNV_OFFSET_BASIS } from '../src/sim/checksum-feed';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { ownerWalkClass } from '../src/sim/owner-walk-class';
import { UnitKind } from '../src/sim/unit-kind';
import { WalkClass } from '../src/sim/walk-rules';
import type { World } from '../src/sim/world';
import type { WorldChange } from '../src/sim/world-command';
import { feedCaptures } from '../src/sim/world-checksum';
import { combatWorld, place, run, runUntil } from './combat-world';
import { warWorld } from './match-world';

/** Slot 1's wall run of `owner-walk-class.test.ts`: walls (105..107, 108) and (109..110, 108), Gate (108, 108), Tower (111, 108), Stairs (109, 109). */
function castle(world: World): { gate: number; tower: number } {
  for (const [from, to] of [[105, 107], [109, 110]]) world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: from, fromTy: 108, toTx: to, toTy: 108 }, 1);
  const at = (kind: ObjectKind, tx: number, ty: number): number => {
    const r = world.apply({ type: 'placeBuilding', kind, tx, ty }, 1);
    if (!r.ok || !('object' in r)) throw new Error('not placed');
    return r.object.id;
  };
  const gate = at(ObjectKind.Gate, 108, 108);
  const tower = at(ObjectKind.Tower, 111, 108);
  at(ObjectKind.Stairs, 109, 109);
  return { gate, tower };
}

function captured(world: World): WorldChange[] {
  const heard: WorldChange[] = [];
  world.onChange((c) => c.type === 'captured' && heard.push(c));
  return heard;
}

describe('capturing gates and towers', () => {
  it('a tower held for ten seconds changes owner', () => {
    const world = warWorld();
    const { tower } = castle(world);
    const heard = captured(world);
    world.spawnUnit(0, UnitKind.Spearman, 111, 108);
    world.spawnUnit(0, UnitKind.Spearman, 112, 109);
    run(world, 99);
    expect(world.objectById(tower)?.owner).toBe(1);
    world.tick();
    expect(world.objectById(tower)?.owner).toBe(0);
    expect(heard.map((c) => [c.object.id, c.object.owner])).toEqual([[tower, 0]]);
  });

  it('a guard on the tower stops the capture', () => {
    const world = warWorld();
    const { tower } = castle(world);
    world.spawnUnit(0, UnitKind.Spearman, 111, 108);
    for (const [tx, ty] of [[112, 108], [111, 109], [112, 109]]) world.spawnUnit(1, UnitKind.Spearman, tx, ty);
    run(world, 5);
    expect([...world.captureHolds()]).toEqual([]);
    run(world, 195);
    expect(world.objectById(tower)?.owner).toBe(1);
  });

  it('a gate held beside it changes owner', () => {
    const world = warWorld();
    const { gate } = castle(world);
    world.spawnUnit(0, UnitKind.Spearman, 108, 107);
    world.spawnUnit(0, UnitKind.Spearman, 107, 109);
    run(world, 100);
    expect(world.objectById(gate)?.owner).toBe(0);
  });

  it('leaving resets the count', () => {
    const world = warWorld();
    const { gate } = castle(world);
    const unit = world.spawnUnit(0, UnitKind.Spearman, 108, 107);
    run(world, 60);
    world.apply({ type: 'orderMove', unitIds: [unit.id], tx: 108, ty: 102 }, 0);
    runUntil(world, () => unit.ty === 102, 100);
    expect([...world.captureHolds()]).toEqual([]);
    world.apply({ type: 'orderMove', unitIds: [unit.id], tx: 108, ty: 107 }, 0);
    runUntil(world, () => unit.ty === 107 && unit.order === 'idle', 100);
    run(world, 60);
    expect(world.objectById(gate)?.owner).toBe(1);
  });

  it('a captured gate serves its new owner', () => {
    const world = warWorld();
    castle(world);
    world.spawnUnit(0, UnitKind.Spearman, 108, 107);
    run(world, 100);
    expect(ownerWalkClass(world, 0)(108, 108)).toBe(WalkClass.Stairs);
    expect(ownerWalkClass(world, 1)(108, 108)).toBe(WalkClass.Blocked);
  });

  it('capturing keeps hit points and the id, and its attacker stops striking it', () => {
    const world = warWorld();
    const { gate } = castle(world);
    const unit = world.spawnUnit(0, UnitKind.Spearman, 108, 107);
    world.apply({ type: 'orderAttack', unitIds: [unit.id], targetObjectId: gate }, 0);
    runUntil(world, () => world.objectById(gate)?.owner === 0, 200);
    const hp = world.buildingHitPoints(gate)!.current;
    expect(hp).toBeLessThan(200);
    run(world, 30);
    expect(world.buildingHitPoints(gate)!.current).toBe(hp);
    expect(world.objectAt(108, 108)?.id).toBe(gate);
    expect(unit.order).toBe('idle');
  });

  it('raiders never capture', () => {
    const world = combatWorld();
    place(world, ObjectKind.Keep, 2, 2);
    const gate = world.spawn(ObjectKind.Gate, 20, 20);
    const heard = captured(world);
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 20, 19);
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 20, 21);
    run(world, 300);
    expect(heard).toEqual([]);
    expect(world.objectById(gate.id)?.owner ?? 0).toBe(0);
  });

  it('holds are in the checksum', () => {
    expect(feedCaptures(FNV_OFFSET_BASIS, [])).toBe(FNV_OFFSET_BASIS);
    expect(feedCaptures(FNV_OFFSET_BASIS, [[5, 0, 50]])).not.toBe(FNV_OFFSET_BASIS);
    expect(feedCaptures(FNV_OFFSET_BASIS, [[5, 0, 50]])).not.toBe(feedCaptures(FNV_OFFSET_BASIS, [[5, 0, 49]]));
    const world = warWorld();
    const { tower } = castle(world);
    world.spawnUnit(0, UnitKind.Spearman, 111, 108);
    run(world, 50);
    expect([...world.captureHolds()]).toEqual([[tower, 0, 50]]);
  });
});
