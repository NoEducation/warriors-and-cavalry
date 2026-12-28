import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import type { Economy } from '../src/sim/economy';
import { moreStorage, storageOf } from '../src/sim/building-storage';
import { ObjectKind } from '../src/sim/object-kind';
import { NO_RESOURCES, RESOURCE_KINDS, ResourceKind, resources } from '../src/sim/resource-kind';
import { TECHNOLOGIES, Technology } from '../src/sim/technology';
import type { World } from '../src/sim/world';
import { effectLines } from '../src/ui/technology-text';
import { combatWorld, run } from './combat-world';

const KEEP_TECHNOLOGIES = [Technology.KeepWalls, Technology.KeepCladding, Technology.IronboundKeep] as const;

const capacities = (world: World): number[] => RESOURCE_KINDS.map((kind) => world.economy.capacity(kind));

function fill(world: World): void {
  for (const kind of RESOURCE_KINDS) (world.economy as Economy).add(kind, world.economy.capacity(kind));
}

function research(world: World, technology: Technology): void {
  fill(world);
  expect(world.apply({ type: 'research', technology })).toMatchObject({ ok: true });
  run(world, TECHNOLOGIES[technology].ticks);
}

/** A world whose only keep is upgraded. */
function upgradedWorld(): { world: World; keepId: number } {
  const world = combatWorld();
  const { id } = world.spawn(ObjectKind.Keep, 4, 4);
  fill(world);
  expect(world.apply({ type: 'upgradeKeep', objectId: id }).ok).toBe(true);
  return { world, keepId: id };
}

describe('storage of a building', () => {
  it('grows with the stage and the level of a keep, and is nothing for a wall of any level', () => {
    expect(storageOf({ kind: ObjectKind.Keep })).toEqual(resources(300, 300, 400, 200, 40, 40));
    expect(storageOf({ kind: ObjectKind.Keep, upgraded: true })).toEqual(resources(600, 600, 800, 400, 80, 80));
    expect(storageOf({ kind: ObjectKind.Keep, upgraded: true, gothic: true, level: 3 })).toEqual(resources(1350, 1350, 1800, 900, 180, 180));
    expect(storageOf({ kind: ObjectKind.Wall, level: 2 })).toEqual(NO_RESOURCES);
  });

  it('tells how much more one form of a keep stores than another', () => {
    expect(moreStorage({ kind: ObjectKind.Keep }, { kind: ObjectKind.Keep, level: 1 })).toEqual(resources(150, 150, 200, 100, 20, 20));
  });
});

describe('keep technologies', () => {
  it('each raise the capacity when finished, and lose nothing in the stores', () => {
    const { world } = upgradedWorld();
    expect(capacities(world)).toEqual([800, 800, 1000, 500, 100, 100]);
    KEEP_TECHNOLOGIES.forEach((technology, i) => {
      research(world, technology);
      const levels = i + 1;
      expect(capacities(world)).toEqual([800 + 150 * levels, 800 + 150 * levels, 1000 + 200 * levels, 500 + 100 * levels, 100 + 20 * levels, 100 + 20 * levels]);
    });
  });

  it('leave amounts granted above the capacity alone', () => {
    const { world } = upgradedWorld();
    fill(world);
    world.apply({ type: 'research', technology: Technology.KeepWalls });
    (world.economy as Economy).grant(ResourceKind.Wood, 5000);
    const wood = world.economy.amount(ResourceKind.Wood);
    run(world, TECHNOLOGIES[Technology.KeepWalls].ticks);
    expect(world.economy.amount(ResourceKind.Wood)).toBe(wood);
  });

  it('are lost with the keep and count at once for the next one', () => {
    const { world, keepId } = upgradedWorld();
    research(world, Technology.KeepWalls);
    expect(world.apply({ type: 'demolish', objectId: keepId }).ok).toBe(true);
    expect(capacities(world)).toEqual([200, 200, 200, 100, 20, 20]);
    world.spawn(ObjectKind.Keep, 4, 4);
    expect(capacities(world)).toEqual([650, 650, 800, 400, 80, 80]);
  });

  it('say in the tree what they add to the stores, in both languages', () => {
    for (const technology of KEEP_TECHNOLOGIES) {
      expect(effectLines(technology).map((line) => line(EN))).toContain('More storage: +150 wood, +150 stone, +200 food, +100 iron, +20 swords, +20 armour');
      expect(effectLines(technology).map((line) => line(PL)).join()).toContain('Większy magazyn: +150 ');
    }
    expect(effectLines(Technology.ButtressedWalls).map((line) => line(EN)).join()).not.toContain('storage');
    expect(effectLines(Technology.GothicKeep).map((line) => line(EN))).toContain('More storage: +300 wood, +300 stone, +400 food, +200 iron, +40 swords, +40 armour');
  });
});
