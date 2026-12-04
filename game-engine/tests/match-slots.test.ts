import { describe, expect, it } from 'vitest';
import { COMBAT_CONFIG } from '../src/sim/combat-config';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import type { WorldCommand } from '../src/sim/world-command';
import { matchSetup, matchWorld, openSlot, playingWorld } from './match-world';

describe('match slots', () => {
  it('slot 1 places its Keep in its own area', () => {
    const result = matchWorld().apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 92, ty: 92 }, 1);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.object.owner).toBe(1);
  });

  it("slot 1 may not place home buildings in slot 0's area", () => {
    const result = matchWorld().apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 }, 1);
    expect(result).toEqual({ ok: false, reason: 'OutsideHomeArea' });
  });

  it("slot 1's gathering building may not touch slot 0's area", () => {
    const world = playingWorld();
    openSlot(world, 1);
    const result = world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx: 30, ty: 30 }, 1);
    expect(result).toEqual({ ok: false, reason: 'InOtherHomeArea' });
  });

  it('openings run per slot', () => {
    const world = playingWorld();
    expect(world.openingOf(1)?.phase).toBe('opening');
    expect(world.opening?.phase).toBe('playing');
  });

  it('slot 1 losing its opening does not stop slot 0', () => {
    const world = matchWorld(matchSetup(5));
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 });
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Granary, tx: 27, ty: 22 });
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Stockpile, tx: 22, ty: 27 });
    for (let i = 0; i < 6; i++) world.tick();
    expect(world.openingOf(1)?.phase).toBe('lost');
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 36, ty: 36 }).ok).toBe(true);
  });

  it('refuses a slot that is not playing', () => {
    const world = matchWorld();
    const command: WorldCommand = { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 };
    const count = world.objectCount;
    for (const slot of [2, -1, 0.5]) {
      expect(world.apply(command, slot)).toEqual({ ok: false, reason: 'UnknownCommand' });
    }
    expect(world.objectCount).toBe(count);
  });

  it('canPlace checks the given slot', () => {
    const world = matchWorld();
    expect(world.canPlace(ObjectKind.Keep, 92, 92, 1).ok).toBe(true);
    expect(world.canPlace(ObjectKind.Keep, 92, 92)).toEqual({ ok: false, reason: 'OutsideHomeArea' });
  });

  it('no raids when the match has none', () => {
    const world = matchWorld({ ...matchSetup(), raids: false });
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 });
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Granary, tx: 27, ty: 22 });
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Stockpile, tx: 22, ty: 27 });
    expect(world.opening?.phase).toBe('playing');
    for (let i = 0; i < COMBAT_CONFIG.firstWaveTicks + 50; i++) world.tick();
    expect(world.raids.ticksToNextWave).toBeNull();
    expect([...world.units()].some((unit) => unit.owner === RAIDERS)).toBe(false);
  });
});
