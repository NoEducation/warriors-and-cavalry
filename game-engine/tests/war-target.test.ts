import { describe, expect, it } from 'vitest';
import { attackTarget } from '../src/ai/war-target';
import { readRealm } from '../src/ai/realm-snapshot';
import { ObjectKind } from '../src/sim/object-kind';
import type { TileCoord } from '../src/sim/tile-coord';
import type { World } from '../src/sim/world';
import { warWorld } from './match-world';

/** Places `kind` for slot 0 and returns its id; fails the test when it does not fit. */
function place(world: World, kind: ObjectKind, tx: number, ty: number): number {
  const result = world.apply({ type: 'placeBuilding', kind, tx, ty }, 0);
  expect(result.ok).toBe(true);
  return world.objectAt(tx, ty)!.id;
}

/** The target slot 1 picks from a group centred on `centre`. */
function pick(world: World, centre: TileCoord, raids: boolean): number | null {
  return attackTarget(world, readRealm(world, 1), centre, raids);
}

describe('attackTarget for assaults and raids', () => {
  const centre = { tx: 50, ty: 50 };

  it('goes for the nearer exposed gatherer, while a full army ignores the nearby Hovel', () => {
    const world = warWorld();
    place(world, ObjectKind.Hovel, 42, 42);
    const hut = place(world, ObjectKind.WoodcutterHut, 60, 38);
    const farm = place(world, ObjectKind.WheatFarm, 35, 62);
    expect([hut, farm]).toContain(pick(world, centre, true));
    expect(pick(world, centre, true)).toBe(hut);
    expect(pick(world, centre, false)).toBe(readRealm(world, 1).enemyKeep!.id);
  });

  it('passes over a hut with an enemy Wall 3 tiles away for an unwalled farm', () => {
    const world = warWorld();
    place(world, ObjectKind.Hovel, 42, 42);
    place(world, ObjectKind.WoodcutterHut, 45, 28);
    place(world, ObjectKind.LowWall, 49, 28); // 3 tiles from the hut's footprint (45..46)
    const farm = place(world, ObjectKind.WheatFarm, 35, 62);
    expect(pick(world, { tx: 60, ty: 30 }, true)).toBe(farm);
  });

  it('ties go to the lowest id', () => {
    const world = warWorld();
    const first = place(world, ObjectKind.WoodcutterHut, 40, 60);
    place(world, ObjectKind.WoodcutterHut, 40, 70);
    expect(pick(world, { tx: 41, ty: 65 }, true)).toBe(first);
  });

  it('falls back to the Hovel when no gatherer is exposed', () => {
    const world = warWorld();
    const hovel = place(world, ObjectKind.Hovel, 42, 42);
    const hut = place(world, ObjectKind.WoodcutterHut, 45, 28);
    place(world, ObjectKind.LowWall, 49, 28);
    expect(hut).toBeGreaterThan(0);
    expect(pick(world, centre, true)).toBe(hovel);
  });
});
