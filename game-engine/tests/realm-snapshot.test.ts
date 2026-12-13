import { describe, expect, it } from 'vitest';
import { readRealm } from '../src/ai/realm-snapshot';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';
import { warWorld } from './match-world';

describe('readRealm', () => {
  it('reads the own Keep, counts and the enemy Keep', () => {
    const realm = readRealm(warWorld(), 1);
    expect(realm.slot).toBe(1);
    expect(realm.keep?.owner).toBe(1);
    expect(realm.keep?.kind).toBe(ObjectKind.Keep);
    expect(realm.counts.get(ObjectKind.Keep)).toBe(1);
    expect(realm.buildings.length).toBe(3);
    expect(realm.enemyKeep?.owner).toBe(0);
    expect(realm.enemyBuildings.length).toBe(3);
    expect(realm.soldiers).toEqual([]);
  });

  it('lists own soldiers and enemy units apart', () => {
    const world = warWorld();
    const mine = world.spawnUnit(1, UnitKind.Archer, 90, 90);
    const theirs = world.spawnUnit(0, UnitKind.Spearman, 30, 30);
    const realm = readRealm(world, 1);
    expect(realm.soldiers.map((u) => u.id)).toEqual([mine.id]);
    expect(realm.enemyUnits.map((u) => u.id)).toEqual([theirs.id]);
  });
});
