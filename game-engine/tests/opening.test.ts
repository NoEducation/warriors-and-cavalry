import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { RESOURCE_KINDS, ResourceKind } from '../src/sim/resource-kind';
import type { World } from '../src/sim/world';
import { matchSetup, matchWorld } from './match-world';

const KEEP = { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 } as const;

function openingWorld(): World {
  return matchWorld(matchSetup(100));
}

function amounts(world: World): number[] {
  return RESOURCE_KINDS.map((kind) => world.economy.amount(kind));
}

function run(world: World, ticks: number): void {
  for (let i = 0; i < ticks; i++) world.tick();
}

describe('the opening stage', () => {
  it('starts with the full time and nothing placed', () => {
    expect(openingWorld().opening).toEqual({ phase: 'opening', ticksLeft: 100, placed: [false] });
  });

  it('refuses everything but the Keep', () => {
    const world = openingWorld();
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 36, ty: 36 })).toEqual({
      ok: false,
      reason: 'NotDuringOpening',
    });
    expect(world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 30, fromTy: 40, toTx: 30, toTy: 45 }).ok).toBe(false);
    expect(world.objectCount).toBe(0);
    expect(world.apply({ type: 'trainUnit', barracksId: 1, unitKind: 1 })).toEqual({
      ok: false,
      reason: 'NotDuringOpening',
    });
  });

  it('places the Keep for free only inside the home area', () => {
    const world = openingWorld();
    const before = amounts(world);
    expect(world.apply({ ...KEEP, tx: 60, ty: 60 })).toEqual({ ok: false, reason: 'OutsideHomeArea' });
    expect(world.raids.ticksToNextWave).toBeNull();
    expect(world.apply(KEEP).ok).toBe(true);
    expect(amounts(world)).toEqual(before);
  });

  it('ends at once when the Keep stands, and then stays over', () => {
    const world = openingWorld();
    world.apply(KEEP);
    expect(world.opening?.phase).toBe('playing');
    expect(world.raids.ticksToNextWave).toBe(3000);
    const wood = world.economy.amount(ResourceKind.Wood);
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 36, ty: 36 }).ok).toBe(true);
    expect(wood - world.economy.amount(ResourceKind.Wood)).toBe(15);
    run(world, 500);
    expect(world.opening?.phase).toBe('playing');
  });

  it('is lost when the time runs out with a building missing, and then refuses every command', () => {
    const world = openingWorld();
    run(world, 100);
    expect(world.opening).toMatchObject({ phase: 'lost', ticksLeft: 0 });
    expect(world.apply(KEEP)).toEqual({ ok: false, reason: 'GameOver' });
    expect(world.apply({ type: 'demolish', objectId: 1 })).toEqual({ ok: false, reason: 'GameOver' });
    expect(world.canPlace(ObjectKind.Keep, 22, 27)).toEqual({ ok: false, reason: 'GameOver' });
  });

  it('is not lost one tick before the time runs out', () => {
    const world = openingWorld();
    run(world, 99);
    expect(world.opening).toMatchObject({ phase: 'opening', ticksLeft: 1 });
  });

  it('refunds nothing for a free building demolished after the opening, but half for a paid one', () => {
    const world = openingWorld();
    const keep = world.apply(KEEP);
    const hovel = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 36, ty: 36 });
    if (!keep.ok || !hovel.ok) throw new Error('not placed');
    const before = amounts(world);
    world.apply({ type: 'demolish', objectId: keep.object.id });
    expect(amounts(world)).toEqual(before);
    world.apply({ type: 'demolish', objectId: hovel.object.id });
    expect(world.economy.amount(ResourceKind.Wood) - before[RESOURCE_KINDS.indexOf(ResourceKind.Wood)]).toBe(7);
  });

  it('does not exist in a world without a match', () => {
    const world = matchWorld(null);
    expect(world.opening).toBeNull();
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 36, ty: 36 }).ok).toBe(true);
  });
});
