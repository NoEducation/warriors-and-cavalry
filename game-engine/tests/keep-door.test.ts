import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { combatWorld, place } from './combat-world';

const BLOCKED = { ok: false, reason: 'BlocksKeepDoor' };

describe('the keep door', () => {
  it('keeps the two tiles in front of it free of buildings', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    for (const tx of [11, 12]) expect(world.canPlace(ObjectKind.LowWall, tx, 14)).toEqual(BLOCKED);
    for (const tx of [10, 13]) expect(world.canPlace(ObjectKind.LowWall, tx, 14)).toEqual({ ok: true });
    expect(world.canPlace(ObjectKind.LowWall, 11, 15)).toEqual({ ok: true });
    expect(world.canPlace(ObjectKind.LowWall, 11, 9)).toEqual({ ok: true }); // behind the keep
    expect(world.canPlace(ObjectKind.Hovel, 12, 14)).toEqual(BLOCKED);
  });

  it('lets a gate stand there, since soldiers walk through it', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    expect(world.canPlace(ObjectKind.Gate, 11, 14)).toEqual({ ok: true });
  });

  it('leaves the two tiles out of a wall line drawn across them', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const result = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 9, fromTy: 14, toTx: 14, toTy: 14 });
    expect(result).toMatchObject({ ok: true, placed: 4, skipped: 2 });
  });

  it('refuses a keep whose door opens onto water or a building, but not one with half its doorstep free', () => {
    const lake = combatWorld(32, (_, ty) => ty === 20);
    expect(lake.canPlace(ObjectKind.Keep, 10, 16)).toEqual(BLOCKED);
    expect(lake.canPlace(ObjectKind.Keep, 10, 21)).toEqual({ ok: true }); // the water is behind it
    const world = combatWorld();
    place(world, ObjectKind.LowWall, 11, 14);
    expect(world.canPlace(ObjectKind.Keep, 10, 10)).toEqual({ ok: true });
    place(world, ObjectKind.LowWall, 12, 14);
    expect(world.canPlace(ObjectKind.Keep, 10, 10)).toEqual(BLOCKED);
  });
});
