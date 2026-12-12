import { describe, expect, it } from 'vitest';
import { readRealm } from '../src/ai/realm-snapshot';
import { WallRing } from '../src/ai/wall-ring';
import { Footprint } from '../src/sim/footprint';
import { ObjectKind } from '../src/sim/object-kind';
import type { World } from '../src/sim/world';
import { warWorld } from './match-world';

/** Slot 1's ring on `world`; fails the test when there is none. */
function ringOf(world: World): WallRing {
  const ring = WallRing.around(world, readRealm(world, 1));
  expect(ring).not.toBeNull();
  return ring!;
}

describe('WallRing', () => {
  it('encloses the Keep, Granary and Stockpile', () => {
    const world = warWorld();
    const ring = ringOf(world);
    const inside = [...world.objects()].filter((o) => o.owner === 1);
    const enclosed = [ObjectKind.Keep, ObjectKind.Granary, ObjectKind.Stockpile];
    expect(inside.map((o) => o.kind).sort()).toEqual(enclosed.sort());
    for (const object of inside) {
      for (const tile of Footprint.of(object.kind, object.tx, object.ty).tiles()) {
        expect(tile.tx).toBeGreaterThan(ring.x0);
        expect(tile.tx).toBeLessThan(ring.x1);
        expect(tile.ty).toBeGreaterThan(ring.y0);
        expect(tile.ty).toBeLessThan(ring.y1);
        expect(ring.holds(tile.tx, tile.ty)).toBe(false);
      }
    }
    expect(ring.tiles().length).toBe(2 * (ring.x1 - ring.x0 + ring.y1 - ring.y0));
    for (const tile of ring.tiles()) expect(ring.holds(tile.tx, tile.ty)).toBe(true);
  });

  it('puts the Gate mid-side facing slot 0 (it lies north-west of slot 1: north wins the tie)', () => {
    const ring = ringOf(warWorld());
    expect(ring.side).toBe('north');
    expect(ring.gate).toEqual({ tx: Math.floor((ring.x0 + ring.x1) / 2), ty: ring.y0 });
  });

  it('puts a 2 x 2 Tower at both ends of that side, each over its corner and otherwise outside the box', () => {
    const ring = ringOf(warWorld());
    expect(ring.towers).toEqual([
      { tx: ring.x0 - 1, ty: ring.y0 - 1 },
      { tx: ring.x1, ty: ring.y0 - 1 },
    ]);
    for (const tower of ring.towers) {
      const tiles = [...Footprint.of(ObjectKind.Tower, tower.tx, tower.ty).tiles()];
      const inBox = tiles.filter((t) => t.tx >= ring.x0 && t.tx <= ring.x1 && t.ty >= ring.y0 && t.ty <= ring.y1);
      expect(inBox.length).toBe(1);
      for (const tile of tiles) expect(ring.holds(tile.tx, tile.ty)).toBe(true);
    }
  });

  it('is null when an own building stands on the perimeter of every margin', () => {
    const world = warWorld();
    // The buildings span tx 92..99, so margins 2..6 put the east side at tx 101..105: three Hovels cover them all.
    for (const tx of [101, 103, 105]) {
      const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx, ty: 95 }, 1);
      expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
    }
    expect(WallRing.around(world, readRealm(world, 1))).toBeNull();
  });

  it('is the same ring for the same world', () => {
    expect(ringOf(warWorld())).toEqual(ringOf(warWorld()));
  });
});
