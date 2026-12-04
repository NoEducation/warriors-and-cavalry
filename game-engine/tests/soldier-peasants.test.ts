import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import type { PeasantView } from '../src/sim/peasant-view';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { run, runUntil } from './combat-world';
import { warWorld } from './match-world';

/** A peasant of `slot` working at a Wheat Farm it placed at (tx, ty), standing still at work. */
function worker(world: World, slot: number, tx: number, ty: number): PeasantView {
  const result = world.apply({ type: 'placeBuilding', kind: ObjectKind.WheatFarm, tx, ty }, slot);
  if (!result.ok || !('object' in result)) throw new Error('farm not placed');
  const farm = result.object.id;
  const at = (): PeasantView | undefined => [...world.peasants()].find((p) => p.workplaceId === farm && p.state === 'working');
  runUntil(world, () => at() !== undefined, 800);
  return at()!;
}

describe('soldiers and enemy peasants', () => {
  it('a soldier strikes an enemy peasant beside it', () => {
    const world = warWorld();
    const peasant = worker(world, 1, 104, 92);
    const full = peasant.hitPoints;
    world.spawnUnit(0, UnitKind.Spearman, peasant.tx + 1, peasant.ty);
    runUntil(world, () => peasant.hitPoints < full, 30);
  });

  it('a soldier does not chase an enemy peasant', () => {
    const world = warWorld();
    const peasant = worker(world, 1, 104, 92);
    const soldier = world.spawnUnit(0, UnitKind.Spearman, peasant.tx + 4, peasant.ty);
    const [tx, ty] = [soldier.tx, soldier.ty];
    for (let i = 0; i < 50; i++) {
      world.tick();
      expect([soldier.tx, soldier.ty]).toEqual([tx, ty]);
    }
  });

  it("a soldier leaves its own slot's peasants alone", () => {
    const world = warWorld();
    const peasant = worker(world, 0, 34, 22);
    const full = peasant.hitPoints;
    world.spawnUnit(0, UnitKind.Spearman, peasant.tx + 1, peasant.ty);
    run(world, 50);
    expect(peasant.hitPoints).toBe(full);
  });

  it('a soldier prefers an enemy soldier to a peasant', () => {
    const world = warWorld();
    const peasant = worker(world, 1, 104, 92);
    const soldier = world.spawnUnit(0, UnitKind.Spearman, peasant.tx + 1, peasant.ty);
    world.spawnUnit(1, UnitKind.Spearman, peasant.tx + 2, peasant.ty + 1);
    world.tick();
    expect(soldier.target?.type).toBe('unit');
  });

  it('a soldier striking a peasant turns on an enemy soldier coming into sight', () => {
    const world = warWorld();
    const peasant = worker(world, 1, 104, 92);
    const soldier = world.spawnUnit(0, UnitKind.Spearman, peasant.tx + 1, peasant.ty);
    run(world, 3);
    expect(soldier.target?.type).toBe('peasant');
    world.spawnUnit(1, UnitKind.Spearman, soldier.tx + 4, soldier.ty + 4);
    world.tick();
    expect(soldier.target?.type).toBe('unit');
  });
});
