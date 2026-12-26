import { expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind, UNIT_KINDS } from '../src/sim/unit-kind';
import { combatWorld, place, run, runUntil } from './combat-world';
import { warWorld } from './match-world';
import { knowWalls } from './know-walls';

it('builds siege engines only at a workshop and keeps soldiers at barracks', () => {
  const world = combatWorld();
  const shop = place(world, ObjectKind.SiegeWorkshop, 4, 4);
  const barracks = place(world, ObjectKind.Barracks, 10, 4);
  const train = (barracksId: number, unitKind: UnitKind) => world.apply({ type: 'trainUnit', barracksId, unitKind });
  expect(train(shop.id, UnitKind.Knight).ok).toBe(false);
  expect(train(barracks.id, UnitKind.BatteringRam).ok).toBe(false);
  expect(train(shop.id, UnitKind.BatteringRam).ok).toBe(true);
  run(world, UNIT_KINDS[UnitKind.BatteringRam].trainTicks);
  expect([...world.units()].map(u => u.kind)).toEqual([UnitKind.BatteringRam]);
});

it('shares the last army slot between the workshop and barracks', () => {
  const world = combatWorld();
  const shop = world.spawn(ObjectKind.SiegeWorkshop, 4, 4);
  const barracks = world.spawn(ObjectKind.Barracks, 10, 4);
  expect(world.soldiers.room).toBe(100);
  for (let i = 0; i < 99; i++) world.spawnUnit(0, UnitKind.Spearman, 20, 20);
  expect(world.apply({ type: 'trainUnit', barracksId: shop.id, unitKind: UnitKind.BatteringRam }).ok).toBe(true);
  const recruit = { type: 'trainUnit', barracksId: barracks.id, unitKind: UnitKind.Spearman } as const;
  expect(world.apply(recruit)).toEqual({ ok: false, reason: 'NoSoldierRoom' });
  world.apply({ type: 'cancelTraining', barracksId: shop.id, entryId: 1 });
  expect(world.apply(recruit).ok).toBe(true);
});

it('approaches to range and lobs a delayed stone over a wall', () => {
  const world = warWorld();
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Barracks, tx: 97, ty: 92 }, 1);
  const goal = world.objectAt(97, 92)!;
  placeEnemyWall(world);
  const engine = world.spawnUnit(0, UnitKind.Catapult, 98, 68);
  world.apply({ type: 'orderAttack', unitIds: [engine.id], targetObjectId: goal.id });
  runUntil(world, () => engine.lastStrikeTick >= 0, 200);
  expect(engine.ty).toBe(74);
  expect(world.buildingHitPoints(goal.id)?.current).toBe(200);
  run(world, 10);
  expect(world.buildingHitPoints(goal.id)?.current).toBeLessThan(200);
  runUntil(world, () => !world.objectById(goal.id), 150);
  expect(world.objectById(goal.id)).toBeUndefined();
});

function placeEnemyWall(world: ReturnType<typeof warWorld>): void {
  expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.LowWall, tx: 98, ty: 90 }, 1).ok).toBe(true);
}

it.each([ObjectKind.Wall, ObjectKind.Tower])('rams break adjacent fortification %i in seconds despite arrows', kind => {
  const world = knowWalls(warWorld(), 1);
  expect(world.apply({ type: 'placeBuilding', kind, tx: 98, ty: 89 }, 1).ok).toBe(true);
  const goal = world.objectAt(98, 89)!;
  const ram = world.spawnUnit(0, UnitKind.BatteringRam, 98, 88);
  const archer = world.spawnUnit(1, UnitKind.Archer, 97, 88);
  world.apply({ type: 'orderAttack', unitIds: [ram.id], targetObjectId: goal.id });
  world.tick();
  expect(ram.hitPoints).toBe(39);
  runUntil(world, () => !world.objectById(goal.id), 65);
  expect(archer.hitPoints).toBe(35);
});

it.each([UnitKind.Catapult, UnitKind.BatteringRam])('engine %i cannot fight back even on orders', kind => {
  const world = warWorld();
  const engine = world.spawnUnit(0, kind, 50, 50);
  const enemy = world.spawnUnit(1, UnitKind.Spearman, 51, 50);
  const attack = { type: 'orderAttack', targetUnitId: enemy.id } as const;
  expect(world.apply({ ...attack, unitIds: [engine.id] }).ok).toBe(false);
  run(world, 32);
  expect(enemy.hitPoints).toBe(60);
  if (kind === UnitKind.BatteringRam) expect(world.unitById(engine.id)).toBeUndefined();
  const ally = world.spawnUnit(0, UnitKind.Knight, 49, 50);
  expect(world.apply({ ...attack, unitIds: [engine.id, ally.id] })).toEqual({ ok: true, ordered: 1 });
});
