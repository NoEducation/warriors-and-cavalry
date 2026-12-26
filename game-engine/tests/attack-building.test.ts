import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import type { WorldCommand } from '../src/sim/world-command';
import { run, runUntil } from './combat-world';
import { warWorld } from './match-world';

/** Slot 1's Barracks, placed on demand at (97, 92). */
function barracksOf(world: World): number {
  if (!world.objectAt(97, 92)) world.apply({ type: 'placeBuilding', kind: ObjectKind.Barracks, tx: 97, ty: 92 }, 1);
  const barracks = world.objectAt(97, 92);
  if (barracks?.kind !== ObjectKind.Barracks || barracks.owner !== 1) throw new Error('no slot 1 barracks');
  return barracks.id;
}

/** Slot-0 Spearmen at (96 + i, 85), `n` of them. */
function spearmen(world: World, n: number): number[] {
  return Array.from({ length: n }, (_, i) => world.spawnUnit(0, UnitKind.Spearman, 96 + i, 85).id);
}

function attack(world: World, ids: readonly number[], objectId: number): void {
  const r = world.apply({ type: 'orderAttack', unitIds: ids, targetObjectId: objectId }, 0);
  if (!r.ok) throw new Error(`order failed: ${r.reason}`);
}

/** A closed ring of slot-1 wall from (96, 91) to (100, 95) around its Barracks, with no gate. */
function ring(world: World): void {
  for (const [fx, fy, tx, ty] of [[96, 91, 100, 91], [100, 92, 100, 95], [96, 95, 99, 95], [96, 92, 96, 94]]) {
    const r = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: fx, fromTy: fy, toTx: tx, toTy: ty }, 1);
    if (!r.ok) throw new Error(`wall failed: ${r.reason}`);
  }
}

/** `ring`, but with a slot-1 Gate at (98, 91) in its north side instead of a wall piece. */
function ringWithGate(world: World): number {
  for (const [fx, fy, tx, ty] of [[96, 91, 97, 91], [99, 91, 100, 91], [100, 92, 100, 95], [96, 95, 99, 95], [96, 92, 96, 94]]) {
    const r = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: fx, fromTy: fy, toTx: tx, toTy: ty }, 1);
    if (!r.ok) throw new Error(`wall failed: ${r.reason}`);
  }
  const gate = world.apply({ type: 'placeBuilding', kind: ObjectKind.Gate, tx: 98, ty: 91 }, 1);
  if (!gate.ok || !('object' in gate)) throw new Error('gate failed');
  return gate.object.id;
}

describe('attacking an enemy building', () => {
  it('remembers the soldier actually shot during a building attack after the victim is removed', () => {
    const world = warWorld();
    const goal = barracksOf(world);
    const archers = Array.from({ length: 6 }, () => world.spawnUnit(0, UnitKind.Archer, 45, 50));
    const victim = world.spawnUnit(1, UnitKind.Archer, 55, 50);
    attack(world, archers.map((a) => a.id), goal);
    world.tick();
    expect(world.unitById(victim.id)).toBeUndefined();
    expect(archers[5].target).toEqual({ type: 'building', id: goal });
    expect(archers[5].lastStrikeWithKnife).toBe(false);
    expect(archers[5].lastStrikeAim).toMatchObject({ fromTx: 45, fromTy: 50, tx: 55, ty: 50, unitId: victim.id });
  });

  it('an archer walks up to a building and switches to a knife before dealing damage', () => {
    const world = warWorld();
    const id = barracksOf(world);
    const archer = world.spawnUnit(0, UnitKind.Archer, 98, 87);
    const hp = world.buildingHitPoints(id)!.current;
    attack(world, [archer.id], id);
    runUntil(world, () => world.buildingHitPoints(id)!.current < hp, 300);
    expect(archer.ty).toBe(91);
    expect(archer.lastStrikeWithKnife).toBe(true);
  });

  it('stops breaking a gate in the way once its side has captured it', () => {
    const world = warWorld();
    const gate = ringWithGate(world);
    const barracks = barracksOf(world);
    const ids = [world.spawnUnit(0, UnitKind.Spearman, 98, 85).id];
    attack(world, ids, barracks);
    runUntil(world, () => world.objectById(gate)?.owner === 0, 1000);
    const hp = world.buildingHitPoints(gate)!.current;
    run(world, 150);
    expect(world.buildingHitPoints(gate)?.current).toBe(hp);
  });

  it('soldiers ordered at an enemy building strike it until it falls', () => {
    const world = warWorld();
    const barracks = barracksOf(world);
    const ids = spearmen(world, 4);
    attack(world, ids, barracks);
    runUntil(world, () => world.objectById(barracks) === undefined, 2000);
    run(world, 2);
    for (const id of ids) expect(world.unitById(id)?.order).toBe('idle');
  });

  it('cannot attack an own building', () => {
    const world = warWorld();
    const own = world.objectAt(22, 22)!;
    const ids = spearmen(world, 1);
    expect(world.apply({ type: 'orderAttack', unitIds: ids, targetObjectId: own.id }, 0)).toEqual({ ok: false, reason: 'UnknownObject' });
  });

  it('cannot attack a tree', () => {
    const world = warWorld();
    const tree = world.spawn(ObjectKind.Tree, 60, 60);
    const ids = spearmen(world, 1);
    expect(world.apply({ type: 'orderAttack', unitIds: ids, targetObjectId: tree.id }, 0)).toEqual({ ok: false, reason: 'UnknownObject' });
  });

  it('a command with both targets or neither is malformed', () => {
    const world = warWorld();
    const barracks = barracksOf(world);
    const ids = spearmen(world, 1);
    const enemy = world.spawnUnit(1, UnitKind.Spearman, 60, 60).id;
    const both = { type: 'orderAttack', unitIds: ids, targetUnitId: enemy, targetObjectId: barracks } as unknown as WorldCommand;
    expect(world.apply(both, 0)).toEqual({ ok: false, reason: 'UnknownCommand' });
    expect(world.apply({ type: 'orderAttack', unitIds: ids } as unknown as WorldCommand, 0)).toEqual({ ok: false, reason: 'UnknownCommand' });
  });

  it('breaks through an enemy wall in the way', () => {
    const world = warWorld();
    ring(world);
    const barracks = barracksOf(world);
    const ids = spearmen(world, 4);
    attack(world, ids, barracks);
    let hole = 0;
    runUntil(world, () => {
      for (const id of ids) hole ||= world.unitById(id)?.breachId ?? 0;
      return world.objectById(barracks) === undefined;
    }, 4000);
    expect(hole).not.toBe(0);
    expect(world.objectById(hole)).toBeUndefined();
  });

  it('never breaks through its own buildings', () => {
    const world = warWorld();
    ring(world);
    const own = [];
    for (let tx = 90; tx <= 104; tx++) own.push(world.spawn(ObjectKind.Wall, tx, 88).id); // slot 0's
    const barracks = barracksOf(world);
    attack(world, spearmen(world, 4), barracks);
    runUntil(world, () => world.objectById(barracks) === undefined, 4000);
    for (const id of own) expect(world.buildingHitPoints(id)?.current).toBe(150);
  });

  it('fights an enemy soldier that attacks it on the way', () => {
    const world = warWorld();
    const barracks = barracksOf(world);
    const enemy = world.spawnUnit(1, UnitKind.Spearman, 98, 89);
    attack(world, spearmen(world, 4), barracks);
    runUntil(world, () => enemy.hitPoints < 60 || world.objectById(barracks) === undefined, 2000);
    expect(enemy.hitPoints).toBeLessThan(60);
  });

  it('goes back to its building after beating an enemy on the way', () => {
    const world = warWorld();
    const barracks = barracksOf(world);
    const ids = spearmen(world, 2);
    const enemy = world.spawnUnit(1, UnitKind.Spearman, 97, 88);
    attack(world, ids, barracks);
    runUntil(world, () => enemy.hitPoints <= 0, 1000);
    expect(ids.map((id) => world.unitById(id)?.order)).toContain('attack');
    runUntil(world, () => world.objectById(barracks) === undefined, 3000);
  });

  it('same seed, same result', () => {
    const play = (): number => {
      const world = warWorld();
      ring(world);
      const barracks = barracksOf(world); // before the enemy comes near, or it may not be placed
      attack(world, spearmen(world, 4), barracks);
      world.spawnUnit(1, UnitKind.Spearman, 98, 89);
      run(world, 1500);
      return worldChecksum(world);
    };
    expect(play()).toBe(play());
  });
});
