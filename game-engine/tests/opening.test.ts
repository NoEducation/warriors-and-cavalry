import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { RESOURCE_KINDS, ResourceKind } from '../src/sim/resource-kind';
import type { World } from '../src/sim/world';
import { matchSetup, matchWorld } from './match-world';

const KEEP = { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 } as const;
const GRANARY = { type: 'placeBuilding', kind: ObjectKind.Granary, tx: 27, ty: 22 } as const;
const STOCKPILE = { type: 'placeBuilding', kind: ObjectKind.Stockpile, tx: 22, ty: 27 } as const;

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
    expect(openingWorld().opening).toEqual({ phase: 'opening', ticksLeft: 100, placed: [false, false, false] });
  });

  it('refuses everything but the Keep, Granary and Stockpile', () => {
    const world = openingWorld();
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 36, ty: 36 })).toEqual({
      ok: false,
      reason: 'NotDuringOpening',
    });
    expect(world.apply({ type: 'placeWallLine', fromTx: 30, fromTy: 40, toTx: 30, toTy: 45 }).ok).toBe(false);
    expect(world.objectCount).toBe(0);
    expect(world.apply({ type: 'trainUnit', barracksId: 1, unitKind: 1 })).toEqual({
      ok: false,
      reason: 'NotDuringOpening',
    });
  });

  it('places the three opening buildings for free, one of each, inside the area', () => {
    const world = openingWorld();
    const before = amounts(world);
    expect(world.apply(KEEP).ok).toBe(true);
    expect(world.apply({ ...KEEP, tx: 34, ty: 34 })).toEqual({ ok: false, reason: 'AlreadyPlaced' });
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Granary, tx: 60, ty: 60 })).toEqual({
      ok: false,
      reason: 'OutsideHomeArea',
    });
    expect(world.apply(GRANARY).ok).toBe(true);
    expect(world.opening?.placed).toEqual([true, true, false]);
    expect(amounts(world)).toEqual(before);
  });

  it('holds the raids back while the opening lasts, even with a Keep standing', () => {
    const world = openingWorld();
    world.apply(KEEP);
    expect(world.raids.ticksToNextWave).toBeNull();
  });

  it('ends at once when the third building stands, and then stays over', () => {
    const world = openingWorld();
    world.apply(KEEP);
    world.apply(GRANARY);
    world.apply(STOCKPILE);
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
    world.apply(KEEP);
    world.apply(GRANARY);
    run(world, 100);
    expect(world.opening).toMatchObject({ phase: 'lost', ticksLeft: 0 });
    expect(world.apply(STOCKPILE)).toEqual({ ok: false, reason: 'GameOver' });
    expect(world.apply({ type: 'demolish', objectId: 1 })).toEqual({ ok: false, reason: 'GameOver' });
    expect(world.canPlace(ObjectKind.Stockpile, 22, 27)).toEqual({ ok: false, reason: 'GameOver' });
  });

  it('is not lost one tick before the time runs out', () => {
    const world = openingWorld();
    run(world, 99);
    expect(world.opening).toMatchObject({ phase: 'opening', ticksLeft: 1 });
  });

  it('un-ticks a demolished opening building without a refund, and is lost if it is not placed again', () => {
    const world = openingWorld();
    const before = amounts(world);
    const keep = world.apply(KEEP);
    if (!keep.ok) throw new Error('keep not placed');
    expect(world.apply({ type: 'demolish', objectId: keep.object.id }).ok).toBe(true);
    expect(world.opening?.placed).toEqual([false, false, false]);
    expect(amounts(world)).toEqual(before);
    run(world, 100);
    expect(world.opening?.phase).toBe('lost');
  });

  it('refunds nothing for a free building demolished after the opening, but half for a paid one', () => {
    const world = openingWorld();
    world.apply(KEEP);
    const granary = world.apply(GRANARY);
    world.apply(STOCKPILE);
    const hovel = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 36, ty: 36 });
    if (!granary.ok || !hovel.ok) throw new Error('not placed');
    const before = amounts(world);
    world.apply({ type: 'demolish', objectId: granary.object.id });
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
