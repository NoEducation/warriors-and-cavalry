import { describe, expect, it } from 'vitest';
import { Economy } from '../src/sim/economy';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { RESOURCE_KINDS } from '../src/sim/resource-kind';
import { TECHNOLOGIES, Technology } from '../src/sim/technology';
import { UnitKind, UNIT_KINDS } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { combatWorld, run, runUntil } from './combat-world';

function fill(world: World): void {
  const economy = world.economy as Economy;
  for (const kind of RESOURCE_KINDS) economy.add(kind, economy.capacity(kind));
}

describe('soldiers unlocked by research', () => {
  it('trains crossbowmen only once crossbows are researched', () => {
    const world = combatWorld(48);
    const keep = world.spawn(ObjectKind.Keep, 1, 1);
    const barracks = world.spawn(ObjectKind.Barracks, 10, 10);
    world.apply({ type: 'upgradeKeep', objectId: keep.id });
    const train = { type: 'trainUnit', barracksId: barracks.id, unitKind: UnitKind.Crossbowman } as const;
    fill(world);
    expect(world.apply(train)).toEqual({ ok: false, reason: 'NotResearched' });
    for (const technology of [Technology.BodkinArrows, Technology.Crossbows]) {
      fill(world);
      world.apply({ type: 'research', technology });
      run(world, TECHNOLOGIES[technology].ticks);
    }
    fill(world);
    expect(world.apply(train).ok).toBe(true);
    run(world, UNIT_KINDS[UnitKind.Crossbowman].trainTicks);
    expect([...world.units()].map((u) => u.kind)).toEqual([UnitKind.Crossbowman]);
  });

  it('lets a crossbowman shoot from where it stands and never walk after an enemy', () => {
    const world = combatWorld();
    const shooter = world.spawnUnit(0, UnitKind.Crossbowman, 5, 10);
    const near = world.spawnUnit(RAIDERS, UnitKind.Archer, 16, 10);
    run(world, 1);
    expect(near.hitPoints).toBe(35 - 16);
    expect(shooter.lastStrikeWithKnife).toBe(false);
    const far = combatWorld();
    const still = far.spawnUnit(0, UnitKind.Crossbowman, 5, 10);
    far.spawnUnit(0, UnitKind.Catapult, 17, 10);
    run(far, 20);
    expect([still.tx, still.ty]).toEqual([5, 10]);
  });

  it('rides twice as fast as a knight walks', () => {
    const ticks = (kind: UnitKind): number => {
      const world = combatWorld();
      const unit = world.spawnUnit(0, kind, 2, 5);
      world.apply({ type: 'orderMove', unitIds: [unit.id], tx: 22, ty: 5 });
      return runUntil(world, () => unit.tx === 22);
    };
    expect(ticks(UnitKind.MountedKnight)).toBeLessThanOrEqual(ticks(UnitKind.Knight) / 2 + 1);
  });

  it('keeps horses off the walls', () => {
    const climbs = (kind: UnitKind): boolean => {
      const world = combatWorld();
      world.spawn(ObjectKind.Wall, 10, 10);
      world.spawn(ObjectKind.Stairs, 10, 11);
      const unit = world.spawnUnit(0, kind, 10, 14);
      world.apply({ type: 'orderMove', unitIds: [unit.id], tx: 10, ty: 10 });
      run(world, 100);
      return unit.tx === 10 && unit.ty === 10;
    };
    expect(climbs(UnitKind.Knight)).toBe(true);
    expect(climbs(UnitKind.MountedKnight)).toBe(false);
  });
});
