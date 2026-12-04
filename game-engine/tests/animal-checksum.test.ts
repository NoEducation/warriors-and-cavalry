import { describe, expect, it } from 'vitest';
import { AnimalKind } from '../src/sim/animal-kind';
import { feedAnimals } from '../src/sim/animal-checksum';
import { FNV_OFFSET_BASIS } from '../src/sim/checksum-feed';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { combatWorld, run } from './combat-world';

/** A world that has run `before` ticks, gains one deer, then runs `after` more ticks. */
function deerWorld(before: number, after: number): World {
  const world = combatWorld();
  run(world, before);
  world.spawnAnimal(AnimalKind.Deer, 16, 16);
  run(world, after);
  return world;
}

describe('the checksum of the animals', () => {
  it('changes when an animal moves', () => {
    const world = deerWorld(0, 0);
    const before = worldChecksum(world);
    const deer = [...world.animals()][0];
    let moved = false;
    for (let i = 0; i < 400 && !moved; i++) {
      world.tick();
      moved = deer.tx !== 16 || deer.ty !== 16;
    }
    expect(moved).toBe(true);
    expect(worldChecksum(world)).not.toBe(before);
  });

  it('changes when an animal\'s rest changes', () => {
    // Compared through feedAnimals alone, so the tick count does not tell the two ticks apart: between them only the
    // resting deer's rest ticks run down.
    const world = deerWorld(0, 0);
    const deer = [...world.animals()][0];
    for (let i = 0; i < 2000 && !(deer.restTicks > 1); i++) world.tick();
    expect(deer.restTicks).toBeGreaterThan(1);
    const [tx, ty, rest, before] = [deer.tx, deer.ty, deer.restTicks, feedAnimals(FNV_OFFSET_BASIS, world)];
    world.tick();
    expect([deer.tx, deer.ty, deer.restTicks]).toEqual([tx, ty, rest - 1]);
    expect(feedAnimals(FNV_OFFSET_BASIS, world)).not.toBe(before);
  });

  it('is equal for equal worlds after 500 ticks', () => {
    expect(worldChecksum(deerWorld(0, 500))).toBe(worldChecksum(deerWorld(0, 500)));
  });
});
