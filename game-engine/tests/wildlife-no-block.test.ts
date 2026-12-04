import { describe, expect, it } from 'vitest';
import { AnimalKind } from '../src/sim/animal-kind';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import { combatWorld, place, run, runUntil } from './combat-world';

describe('animals never block people', () => {
  it('a building can be placed on a tile an animal stands on', () => {
    const world = combatWorld();
    world.spawnAnimal(AnimalKind.Deer, 10, 10);
    const result = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 10, ty: 10 });
    expect(result.ok).toBe(true);
  });

  it('a unit walks across a crowd of animals to its destination', () => {
    const world = combatWorld();
    for (let ty = 8; ty <= 14; ty++) for (let tx = 8; tx <= 14; tx++) world.spawnAnimal(AnimalKind.Deer, tx, ty);
    const soldier = world.spawnUnit(0, UnitKind.Spearman, 2, 11).id;
    world.apply({ type: 'orderMove', unitIds: [soldier], tx: 20, ty: 11 });
    runUntil(world, () => world.unitById(soldier)?.tx === 20, 600);
  });

  it('peasants reach their workplace through a crowd of animals', () => {
    const world = combatWorld();
    place(world, ObjectKind.Keep, 2, 2);
    for (let ty = 0; ty <= 10; ty++) for (let tx = 6; tx <= 10; tx++) world.spawnAnimal(AnimalKind.Deer, tx, ty);
    place(world, ObjectKind.WheatFarm, 12, 2);
    runUntil(world, () => [...world.peasants()].some((p) => p.state === 'working'), 800);
  });

  it('raiders keep targeting buildings, units and peasants, never an animal', () => {
    const world = combatWorld();
    place(world, ObjectKind.Keep, 2, 2);
    world.spawnUnit(0, UnitKind.Spearman, 8, 8);
    const raider = world.spawnUnit(RAIDERS, UnitKind.Spearman, 14, 14).id;
    for (let i = 0; i < 6; i++) world.spawnAnimal(AnimalKind.Wolf, 13 + (i % 3), 13 + (i >> 1));
    const allowed = new Set(['building', 'unit', 'peasant']);
    for (let i = 0; i < 300; i++) {
      world.tick();
      const target = world.unitById(raider)?.target;
      if (target) expect(allowed.has(target.type)).toBe(true);
    }
    run(world, 1);
    expect(world.unitById(raider)?.target).not.toBeNull();
  });
});
