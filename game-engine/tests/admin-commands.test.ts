import { describe, expect, it } from 'vitest';
import { isWorldCommand } from '../src/sim/command-schema';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { RESOURCE_KINDS, ResourceKind, resources } from '../src/sim/resource-kind';
import { TECHNOLOGY_LIST } from '../src/sim/technology';
import { UNIT_KIND_LIST, UnitKind } from '../src/sim/unit-kind';
import { isTopLevel } from '../src/sim/walk-rules';
import type { World } from '../src/sim/world';
import { combatWorld, place, run } from './combat-world';

const { Wood } = ResourceKind;
const ALL_KINDS = [...UNIT_KIND_LIST, UnitKind.Berserker];

function placeUnits(world: World, unitKind: UnitKind, tx: number, ty: number, count = 1, owner = world.homeSlot): ReturnType<World['applyAdmin']> {
  return world.applyAdmin({ type: 'placeUnits', owner, unitKind, count, tx, ty });
}

describe('unlimited resources', () => {
  it('pays for everything without taking anything, and ends where it began', () => {
    const world = combatWorld();
    const before = RESOURCE_KINDS.map((kind) => world.economy.amount(kind));
    world.applyAdmin({ type: 'setUnlimited', unlimited: true });
    for (let i = 0; i < 5; i++) place(world, ObjectKind.Hovel, 2 + 4 * i, 2);
    expect(world.economy.amount(Wood)).toBe(9999);
    expect(world.economy.amount(Wood)).toBeLessThan(world.economy.capacity(Wood)); // workers never find the stores full
    world.applyAdmin({ type: 'setUnlimited', unlimited: false });
    expect(RESOURCE_KINDS.map((kind) => world.economy.amount(kind))).toEqual(before);
  });
});

describe('granted resources', () => {
  it('go past the capacity and can be spent', () => {
    const world = combatWorld();
    world.applyAdmin({ type: 'grantResource', kind: Wood, amount: 200 });
    expect(world.economy.amount(Wood)).toBe(300);
    expect(world.economy.capacity(Wood)).toBe(200);
    run(world, 5);
    expect(world.economy.canAfford(resources(300, 0, 0))).toBe(true);
  });
});

describe('placed soldiers', () => {
  it('can be of every kind, for the player and the raiders, and then fight on their own', () => {
    const world = combatWorld(48);
    world.spawn(ObjectKind.Keep, 40, 40);
    for (const [i, kind] of ALL_KINDS.entries()) {
      expect(placeUnits(world, kind, 4 + 4 * i, 8, 3)).toEqual({ ok: true });
      expect(placeUnits(world, kind, 4 + 4 * i, 13, 3, RAIDERS)).toEqual({ ok: true });
    }
    expect([...world.units()]).toHaveLength(6 * ALL_KINDS.length);
    run(world, 600);
    expect(world.report.enemies).toBeGreaterThan(0);
    expect(world.report.casualties).toBeGreaterThan(0);
  });

  it('stand on tiles of their own, beside those already there', () => {
    const world = combatWorld();
    placeUnits(world, UnitKind.Archer, 10, 10, 10);
    placeUnits(world, UnitKind.Archer, 10, 10, 10);
    expect(new Set([...world.units()].map((u) => `${u.tx},${u.ty}`)).size).toBe(20);
  });

  it('may start on the keep roof, but horses and engines stay on the ground', () => {
    const world = combatWorld();
    const keep = world.spawn(ObjectKind.Keep, 12, 12);
    const levels = (kind: UnitKind): boolean[] => {
      placeUnits(world, kind, keep.tx + 1, keep.ty + 1, 2);
      return [...world.units()].filter((u) => u.kind === kind).map((u) => isTopLevel(world.walkClass(u.tx, u.ty)));
    };
    expect(levels(UnitKind.Archer)).toEqual([true, true]);
    expect(levels(UnitKind.MountedKnight)).toEqual([false, false]);
    expect(levels(UnitKind.Catapult)).toEqual([false, false]);
  });

  it('are refused in the middle of water and for a slot that is not playing', () => {
    const world = combatWorld(48, (tx) => tx > 10);
    expect(placeUnits(world, UnitKind.Knight, 40, 20)).toEqual({ ok: false, reason: 'NoRoom' });
    expect(placeUnits(world, UnitKind.Knight, 4, 20, 1, 3)).toEqual({ ok: false, reason: 'UnknownOwner' });
    expect([...world.units()]).toHaveLength(0);
  });
});

describe('finishing all research', () => {
  it('does every technology once and improves those who already serve', () => {
    const world = combatWorld();
    placeUnits(world, UnitKind.Archer, 10, 10);
    const [archer] = world.units();
    const before = archer.hitPoints;
    world.applyAdmin({ type: 'finishResearch' });
    world.applyAdmin({ type: 'finishResearch' });
    const research = world.researchOf(world.homeSlot)!;
    expect(research.finished).toEqual(TECHNOLOGY_LIST);
    expect(research.canTrain(UnitKind.MountedKnight) && research.canBuild(ObjectKind.GreatWall)).toBe(true);
    expect(archer.level).toBe(3);
    expect(archer.hitPoints).toBeGreaterThan(before);
  });
});

it('admin commands are no player commands, so none can come over the network', () => {
  for (const type of ['setUnlimited', 'grantResource', 'placeUnits', 'finishResearch']) {
    expect(isWorldCommand({ type, unlimited: true, kind: 0, amount: 1, owner: 0, unitKind: 1, count: 1, tx: 1, ty: 1 })).toBe(false);
  }
});
