import { describe, expect, it } from 'vitest';
import { tileInArea } from '../src/sim/home-area';
import { ObjectKind } from '../src/sim/object-kind';
import { matchSetup, matchWorld, playingWorld } from './match-world';

const OWN = matchSetup().homeAreas[0];

describe('home area placement', () => {
  it('lets a home building stand inside the own area', () => {
    expect(playingWorld().apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 36, ty: 36 }).ok).toBe(true);
  });

  it('refuses a home building outside the own area', () => {
    const result = playingWorld().apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 60, ty: 60 });
    expect(result).toEqual({ ok: false, reason: 'OutsideHomeArea' });
  });

  it('refuses a home building whose footprint crosses the edge of the own area', () => {
    // (30, 54) is inside (distance 24), (30, 55) is not.
    const result = playingWorld().apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 30, ty: 53 });
    expect(result).toEqual({ ok: false, reason: 'OutsideHomeArea' });
  });

  it('lets a gathering building stand on open land and in the own area', () => {
    const world = playingWorld();
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx: 60, ty: 60 }).ok).toBe(true);
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx: 36, ty: 36 }).ok).toBe(true);
  });

  it("refuses a gathering building in another player's area", () => {
    const result = playingWorld().apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx: 99, ty: 99 });
    expect(result).toEqual({ ok: false, reason: 'InOtherHomeArea' });
    expect(playingWorld().canPlace(ObjectKind.WoodcutterHut, 99, 99)).toEqual({ ok: false, reason: 'InOtherHomeArea' });
  });

  it('builds the wall pieces of a line inside the own area and skips the rest', () => {
    const result = playingWorld().apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 30, fromTy: 50, toTx: 30, toTy: 60 });
    let inside = 0;
    for (let ty = 50; ty <= 60; ty++) if (tileInArea(OWN, 30, ty)) inside++;
    expect(result).toMatchObject({ ok: true, placed: inside });
    expect(inside).toBe(5);
  });

  it('places anywhere without a match setup, as before', () => {
    const world = matchWorld(null);
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 60, ty: 60 }).ok).toBe(true);
    expect(world.homeAreas).toEqual([]);
  });

  it('knows its home areas and slot', () => {
    const world = playingWorld();
    expect(world.homeAreas).toEqual(matchSetup().homeAreas);
    expect(world.homeSlot).toBe(0);
  });
});
