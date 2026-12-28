import { expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { ResourceKind } from '../src/sim/resource-kind';
import { standHeight, STAND_HEIGHTS } from '../src/sim/stand-height';
import { UnitKind } from '../src/sim/unit-kind';
import { combatWorld, place, run } from './combat-world';
import { warWorld } from './match-world';

it('charges the owner once and raises only the corner', () => {
  const world = warWorld();
  const keep = world.objectAt(22, 22)!;
  const command = { type: 'upgradeKeep', objectId: keep.id } as const;
  expect(world.apply(command, 1)).toEqual({ ok: false, reason: 'NotYours' });
  expect(world.economy.capacity(ResourceKind.Wood)).toBe(500);
  expect(world.apply(command).ok).toBe(true);
  expect(world.apply(command).ok).toBe(false);
  expect(world.objectAt(22, 22)).toMatchObject({ ...keep, upgraded: true });
  expect(standHeight(world, 22, 22)).toBeCloseTo(STAND_HEIGHTS.keepTowerRoof);
  expect(standHeight(world, 25, 25)).toBeCloseTo(STAND_HEIGHTS.keepHallRoof);
  expect(world.economyOf(1)?.capacity(ResourceKind.Wood)).toBe(500);
  expect(world.soldiersOf(1).room).toBe(100);
  expect(world.economy.capacity(ResourceKind.Wood)).toBe(800);
  expect(world.economy.capacity(ResourceKind.Food)).toBe(1000);
  expect(world.soldiers.room).toBe(150);
  expect(world.economy.amount(ResourceKind.Wood)).toBe(20);
  expect(world.economy.amount(ResourceKind.Stone)).toBe(20);
  expect(world.apply({ type: 'demolish', objectId: keep.id }).ok).toBe(true);
  expect(world.economy.capacity(ResourceKind.Wood)).toBe(200);
});

it('leaves an unaffordable upgrade untouched', () => {
  const world = combatWorld();
  const keep = place(world, ObjectKind.Keep, 1, 1);
  expect(world.apply({ type: 'upgradeKeep', objectId: keep.id })).toEqual({ ok: false, reason: 'NotEnoughResources' });
  expect(world.objectById(keep.id)).toBe(keep);
});

it('trains in parallel and reserves slots across queues at both limits', () => {
  const world = combatWorld();
  const keep = world.spawn(ObjectKind.Keep, 1, 1);
  const a = world.spawn(ObjectKind.Barracks, 8, 8);
  const b = world.spawn(ObjectKind.Barracks, 14, 8);
  const train = (barracksId: number) => world.apply({ type: 'trainUnit', barracksId, unitKind: UnitKind.Spearman });
  for (let i = 0; i < 98; i++) world.spawnUnit(0, UnitKind.Spearman, 24, 24);
  expect(train(a.id).ok && train(b.id).ok).toBe(true);
  expect(train(a.id)).toEqual({ ok: false, reason: 'NoSoldierRoom' });
  run(world, 100);
  expect(world.soldiers.count).toBe(100);
  expect(world.apply({ type: 'upgradeKeep', objectId: keep.id }).ok).toBe(true);
  for (let i = 0; i < 49; i++) world.spawnUnit(0, UnitKind.Spearman, 24, 24);
  expect(train(a.id).ok).toBe(true);
  expect(train(b.id)).toEqual({ ok: false, reason: 'NoSoldierRoom' });
  world.apply({ type: 'demolish', objectId: keep.id });
  expect(world.soldiers).toMatchObject({ count: 149, room: 100 });
});
