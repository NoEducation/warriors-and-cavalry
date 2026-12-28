import { describe, expect, it } from 'vitest';
import { CastleFalls } from '../src/render/castle-fall/castle-falls';
import { FALL_CONFIG } from '../src/render/castle-fall/fall-timeline';
import { ObjectKind } from '../src/sim/object-kind';
import type { World } from '../src/sim/world';
import { run } from './combat-world';
import { keepId, KEEPS, teamWorld } from './team-world';

/** A war of `teams` in which slot 1 also has a hovel near its Keep and one farther away. */
function warWithHovels(teams: readonly number[]): { world: World; near: number; far: number } {
  const world = teamWorld(teams);
  const hovel = (dx: number): number => {
    const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: KEEPS[1].tx + dx, ty: KEEPS[1].ty + 8 }, 1);
    if (!placed.ok || !('object' in placed)) throw new Error('no hovel');
    return placed.object.id;
  };
  return { world, near: hovel(0), far: hovel(16) };
}

const tearDownKeep = (world: World, slot: number): void => {
  expect(world.apply({ type: 'demolish', objectId: keepId(world, slot) }, slot).ok).toBe(true);
};

describe('CastleFalls', () => {
  it('sets fire to a fallen castle from its Keep outwards, while the others play on', () => {
    const { world, near, far } = warWithHovels([1, 2, 3]);
    const falls = new CastleFalls(world);
    const keep = keepId(world, 1);
    tearDownKeep(world, 1);
    run(world, 1);
    falls.update(world, 0);
    expect(world.outcome.phase).toBe('playing');
    expect(falls.hasFallen(1)).toBe(true);
    expect([...falls.burning()].map((fire) => fire.object.id).sort((a, b) => a - b)).toEqual([keep, near, far].sort((a, b) => a - b));
    const from = (id: number): number => falls.fireOf(id)!.from;
    expect(from(keep)).toBeLessThan(from(near));
    expect(from(near)).toBeLessThan(from(far));
    falls.dispose();
  });

  it('burns nothing for a player who left, nor for a building lost before the castle fell', () => {
    const { world, near, far } = warWithHovels([1, 2, 3]);
    const falls = new CastleFalls(world);
    world.apply({ type: 'demolish', objectId: near }, 1);
    falls.update(world, 0);
    expect(falls.fireOf(near)).toBeUndefined();
    world.apply({ type: 'resign' }, 1);
    run(world, 1);
    falls.update(world, 0);
    expect(world.objectById(far)).toBeUndefined();
    expect([...falls.burning()]).toEqual([]);
    expect(falls.hasFallen(1)).toBe(false);
    falls.dispose();
  });

  it('burns a castle that lost a building in the very frame it fell', () => {
    const { world, near, far } = warWithHovels([1, 2, 3]);
    const falls = new CastleFalls(world);
    world.apply({ type: 'demolish', objectId: near }, 1);
    tearDownKeep(world, 1);
    run(world, 1);
    falls.update(world, 0);
    expect(falls.fireOf(near)).toBeUndefined();
    expect(falls.fireOf(far)).toBeDefined();
    falls.dispose();
  });

  it('burns the last castle too, whose buildings the rules leave standing', () => {
    const { world, near } = warWithHovels([1, 2]);
    const falls = new CastleFalls(world);
    tearDownKeep(world, 1);
    falls.update(world, 0);
    expect(world.outcome.phase).toBe('ended');
    expect(world.objectById(near)).toBeDefined();
    expect(falls.fireOf(near)).toBeDefined();
    expect(falls.fireOf(keepId(world, 0))).toBeUndefined();
    const before = falls.seconds;
    falls.linger(2);
    falls.update(world, 0);
    expect(falls.seconds).toBeCloseTo(before + 2);
    falls.dispose();
  });

  it('forgets a fire once its ruin is gone', () => {
    const { world } = warWithHovels([1, 2, 3]);
    const falls = new CastleFalls(world);
    tearDownKeep(world, 1);
    run(world, 1);
    falls.update(world, 0);
    const { version } = falls;
    falls.linger(FALL_CONFIG.gone + FALL_CONFIG.spreadMost + FALL_CONFIG.spreadChance);
    falls.update(world, 0);
    expect([...falls.burning()]).toEqual([]);
    expect(falls.version).toBeGreaterThan(version);
    falls.dispose();
  });
});
