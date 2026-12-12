import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { type RealmSnapshot, readRealm } from '../src/ai/realm-snapshot';
import { WallRing } from '../src/ai/wall-ring';
import { Footprint } from '../src/sim/footprint';
import type { Facing } from '../src/sim/facing';
import { ObjectKind } from '../src/sim/object-kind';
import { wallLineTiles } from '../src/sim/wall-line';
import type { World } from '../src/sim/world';
import { warWorld } from './match-world';

/** Slot 1's ring on `world`; fails the test when there is none. */
function ringOf(world: World): WallRing {
  const ring = WallRing.around(world, readRealm(world, 1));
  expect(ring).not.toBeNull();
  return ring!;
}

/** Slot 1's snapshot on `warWorld()` with the enemy Keep moved to (tx, ty), or removed when `at` is null. */
function enemyAt(world: World, at: readonly [number, number] | null): RealmSnapshot {
  const snapshot = readRealm(world, 1);
  const enemyKeep = at === null ? null : { ...snapshot.enemyKeep!, tx: at[0], ty: at[1] };
  return { ...snapshot, enemyKeep };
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

  // Slot 1's Keep centre is (94, 93); each enemy Keep below lies plainly on one side of it.
  const sides: ReadonlyArray<readonly [Facing, readonly [number, number] | null]> = [
    ['north', [92, 60]],
    ['east', [120, 92]],
    ['south', [92, 120]],
    ['west', [60, 92]],
    ['north', null],
  ];
  for (const [side, at] of sides) {
    it(`faces ${side} with the enemy Keep at ${at === null ? 'nowhere' : at.join(', ')}`, () => {
      const world = warWorld();
      const ring = WallRing.around(world, enemyAt(world, at))!;
      const { x0, y0, x1, y1 } = ring;
      const mx = Math.floor((x0 + x1) / 2);
      const my = Math.floor((y0 + y1) / 2);
      const expected: Record<Facing, { gate: [number, number]; towers: [number, number][] }> = {
        north: { gate: [mx, y0], towers: [[x0 - 1, y0 - 1], [x1, y0 - 1]] },
        east: { gate: [x1, my], towers: [[x1, y0 - 1], [x1, y1]] },
        south: { gate: [mx, y1], towers: [[x0 - 1, y1], [x1, y1]] },
        west: { gate: [x0, my], towers: [[x0 - 1, y0 - 1], [x0 - 1, y1]] },
      };
      expect(ring.side).toBe(side);
      expect([ring.gate.tx, ring.gate.ty]).toEqual(expected[side].gate);
      expect(ring.towers.map((t) => [t.tx, t.ty])).toEqual(expected[side].towers);
      expect(ring.gateFacing).toBe(side === 'north' || side === 'south' ? 'north' : 'east');
      const first = ring.sides()[0]!;
      expect(wallLineTiles(first.from, first.to)).toContainEqual(ring.gate);
    });
  }

  it('is null when an own building stands on the perimeter of every margin', () => {
    const world = warWorld();
    // The buildings span tx 92..99, so margins 2..6 put the east side at tx 101..105: three Hovels cover them all.
    for (const tx of [101, 103, 105]) {
      const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx, ty: 95 }, 1);
      expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
    }
    expect(WallRing.around(world, readRealm(world, 1))).toBeNull();
  });

  it('takes a wider margin when a building stands in the Gate corridor of a narrower one', () => {
    const world = warWorld();
    // Margin 2 puts the Gate at (95, 90), its corridor at tx 94..96, ty 87..89; this Hovel takes (96, 88) and (96, 89)
    // but not the tile right in front of the Gate. It is on the north side of margins 3 and 4, inside margin 5's box.
    const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 96, ty: 88 }, 1);
    expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
    const ring = ringOf(world);
    expect(ring.y0).toBe(87);
    const c = ring.corridor;
    for (let ty = c.y0; ty <= c.y1; ty++) {
      for (let tx = c.x0; tx <= c.x1; tx++) expect(world.objectAt(tx, ty)).toBeUndefined();
    }
  });

  // Margin 2's box is tx 90..101, ty 90..101 with the Gate at (95, 90): these tiles are on its west, south and east
  // sides, off the Gate, the Towers and the tile behind the Gate. Margin 3's box is tx 89..102, ty 89..102.
  const sideTiles: readonly (readonly [number, number])[] = [
    [90, 92], [90, 94], [90, 96], [90, 98], [90, 100], [92, 101], [94, 101], [96, 101], [98, 101], [100, 101],
    [101, 92], [101, 94], [101, 96], [101, 98], [101, 100],
  ];

  it('fits over a few trees and stumps on its perimeter, which a woodcutter will clear', () => {
    const world = warWorld();
    const [stump, ...trees] = sideTiles.slice(0, AI_CONFIG.wallTreeTiles);
    for (const [tx, ty] of trees) world.spawn(ObjectKind.Tree, tx, ty);
    world.spawn(ObjectKind.Stump, stump![0], stump![1]);
    const ring = ringOf(world);
    expect([ring.x0, ring.y0, ring.x1, ring.y1]).toEqual([90, 90, 101, 101]);
  });

  it(`takes a wider margin when more than wallTreeTiles trees stand on a narrower one's perimeter`, () => {
    const world = warWorld();
    expect(sideTiles.length).toBeGreaterThan(AI_CONFIG.wallTreeTiles);
    for (const [tx, ty] of sideTiles.slice(0, AI_CONFIG.wallTreeTiles + 1)) world.spawn(ObjectKind.Tree, tx, ty);
    const ring = ringOf(world);
    expect([ring.x0, ring.y0, ring.x1, ring.y1]).toEqual([89, 89, 102, 102]);
  });

  it('never takes a tree on a Tower footprint or on the Gate tile', () => {
    for (const [tx, ty] of [[89, 89], [95, 90]] as const) {
      const world = warWorld();
      world.spawn(ObjectKind.Tree, tx, ty);
      expect(ringOf(world).x0).not.toBe(90);
    }
  });

  it('is the same ring for the same world', () => {
    expect(ringOf(warWorld())).toEqual(ringOf(warWorld()));
  });
});
