import { expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { warWorld } from './match-world';

it.each([
  [ObjectKind.Hovel, 12],
  [ObjectKind.WheatFarm, 10],
  [ObjectKind.Stockpile, 5], // one already stands in the opening
  [ObjectKind.Granary, 5],
  [ObjectKind.Barracks, 4],
  [ObjectKind.SiegeWorkshop, 4],
  [ObjectKind.Blacksmith, 4],
  [ObjectKind.Armourer, 4],
  [ObjectKind.WoodcutterHut, 10, 14],
  [ObjectKind.Quarry, 5, 7],
  [ObjectKind.IronMine, 3, 5],
] as const)('limits standing buildings of kind %i independently per realm', (kind, limit, raised: number = limit) => {
  const world = warWorld();
  const full = { ok: false, reason: 'BuildingLimit' };
  const first = world.spawn(kind, 5, 50);
  for (let i = 1; i < limit; i++) {
    expect(world.canPlace(kind, 35, 35, 0)).not.toEqual(full);
    world.spawn(kind, 5 + i * 4, 50);
  }
  expect(world.canPlace(kind, 35, 35, 0)).toEqual(full);
  expect(world.apply({ type: 'placeBuilding', kind, tx: 35, ty: 35 }, 0)).toEqual(full);
  expect(world.canPlace(kind, 110, 110, 1)).not.toEqual(full);
  expect(world.apply({ type: 'demolish', objectId: first.id }, 0).ok).toBe(true);
  expect(world.canPlace(kind, 35, 35, 0)).not.toEqual(full);
  world.spawn(kind, 5, 50);
  expect(world.apply({ type: 'upgradeKeep', objectId: world.objectAt(22, 22)!.id }).ok).toBe(true);
  for (let i = limit; i < raised; i++) {
    expect(world.canPlace(kind, 35, 35, 0)).not.toEqual(full);
    world.spawn(kind, 5 + i * 4, 50);
  }
  expect(world.canPlace(kind, 35, 35, 0)).toEqual(full);
});

it.each([ObjectKind.Wall, ObjectKind.Tower, ObjectKind.Gate, ObjectKind.Stairs])('exempts defence kind %i', (kind) => {
  const world = warWorld();
  for (let i = 0; i < 20; i++) world.spawn(kind, 5 + i * 4, 50);
  expect(world.canPlace(kind, 35, 35)).not.toEqual({ ok: false, reason: 'BuildingLimit' });
});
