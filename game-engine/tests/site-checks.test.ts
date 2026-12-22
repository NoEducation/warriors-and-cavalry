import { describe, expect, it } from 'vitest';
import { readRealm } from '../src/ai/realm-snapshot';
import { touchesRing } from '../src/ai/site-checks';
import { WallRing } from '../src/ai/wall-ring';
import { ObjectKind } from '../src/sim/object-kind';
import type { TileCoord } from '../src/sim/tile-coord';
import type { World } from '../src/sim/world';
import { warWorld } from './match-world';

/** Slot 1's ring on `world`, the enemy Keep moved to (tx, ty) when given. */
function ringOf(world: World, enemy?: readonly [number, number]): WallRing {
  const snapshot = readRealm(world, 1);
  const enemyKeep = enemy === undefined ? snapshot.enemyKeep : { ...snapshot.enemyKeep!, tx: enemy[0], ty: enemy[1] };
  return WallRing.around(world, { ...snapshot, enemyKeep })!;
}

/** The 3 × 3 tiles outside the Gate: across the side one tile each way, outward 1 to 3 tiles. */
function corridorTiles(ring: WallRing): TileCoord[] {
  const out: TileCoord[] = [];
  const north = ring.side === 'north';
  for (let out1 = 1; out1 <= 3; out1++) {
    for (let across = -1; across <= 1; across++) {
      if (north) out.push({ tx: ring.gate.tx + across, ty: ring.gate.ty - out1 });
      else out.push({ tx: ring.gate.tx + out1, ty: ring.gate.ty + across });
    }
  }
  return out;
}

describe('touchesRing', () => {
  it('refuses a Hovel covering any tile of the 3 x 3 corridor outside a north Gate, from either corner', () => {
    const ring = ringOf(warWorld());
    expect(ring.side).toBe('north');
    for (const { tx, ty } of corridorTiles(ring)) {
      expect(touchesRing(ring, ObjectKind.Hovel, { tx, ty })).toBe(true);
      expect(touchesRing(ring, ObjectKind.Hovel, { tx: tx - 1, ty: ty - 1 })).toBe(true);
    }
  });

  it('refuses the corridor outside an east Gate too', () => {
    const ring = ringOf(warWorld(), [120, 92]);
    expect(ring.side).toBe('east');
    for (const tile of corridorTiles(ring)) expect(touchesRing(ring, ObjectKind.Hovel, tile)).toBe(true);
  });

  it('allows a Hovel just past the corridor, beside it or beyond its depth', () => {
    const ring = ringOf(warWorld());
    const { tx: gx, ty: gy } = ring.gate;
    expect(touchesRing(ring, ObjectKind.Hovel, { tx: gx - 1, ty: gy - 5 })).toBe(false);
    expect(touchesRing(ring, ObjectKind.Hovel, { tx: gx + 2, ty: gy - 2 })).toBe(false);
    expect(touchesRing(ring, ObjectKind.Hovel, { tx: gx - 3, ty: gy - 3 })).toBe(false);
  });

  it('allows a Hovel flush against an outer wall away from the Gate, where the world would place it', () => {
    const world = warWorld();
    const ring = ringOf(world);
    const my = Math.floor((ring.y0 + ring.y1) / 2);
    const mx = Math.floor((ring.x0 + ring.x1) / 2);
    const flush: TileCoord[] = [
      { tx: ring.x1 + 1, ty: my }, // east wall
      { tx: mx, ty: ring.y1 + 1 }, // south wall
      { tx: ring.x0 - 2, ty: my }, // west wall
      { tx: ring.x1 - 2, ty: ring.y0 - 2 }, // north wall, between the north-east Tower and the corridor
    ];
    for (const tile of flush) {
      expect(touchesRing(ring, ObjectKind.Hovel, tile)).toBe(false);
      expect(world.canPlace(ObjectKind.Hovel, tile.tx, tile.ty, 1).ok).toBe(true);
    }
  });

  it('refuses the walls, the inside and the Towers, and allows everything when there is no ring', () => {
    const ring = ringOf(warWorld());
    expect(touchesRing(ring, ObjectKind.Hovel, { tx: ring.x1, ty: ring.y1 - 3 })).toBe(true);
    expect(touchesRing(ring, ObjectKind.Hovel, { tx: ring.x0 + 1, ty: ring.y0 + 1 })).toBe(true);
    expect(touchesRing(ring, ObjectKind.Hovel, { tx: ring.x1 + 1, ty: ring.y0 - 2 })).toBe(true);
    expect(touchesRing(null, ObjectKind.Hovel, ring.gate)).toBe(false);
  });
});
