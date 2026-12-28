import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { enemySide } from '../src/ai/enemy-side';
import type { OuterWard, WardPiece } from '../src/ai/outer-ward';
import { type RealmSnapshot, readRealm } from '../src/ai/realm-snapshot';
import { WallRing } from '../src/ai/wall-ring';
import { WardPlanner } from '../src/ai/ward-planner';
import type { Facing } from '../src/sim/facing';
import { ObjectKind } from '../src/sim/object-kind';
import type { TileCoord } from '../src/sim/tile-coord';
import { TileType } from '../src/sim/tiles';
import type { World } from '../src/sim/world';
import { warWorld } from './match-world';

/** Slot 1's snapshot with the enemy Keep moved to (tx, ty). */
function enemyAt(world: World, tx: number, ty: number): RealmSnapshot {
  const snapshot = readRealm(world, 1);
  return { ...snapshot, enemyKeep: { ...snapshot.enemyKeep!, tx, ty } };
}

/** Slot 1's ring and the ward round it; fails the test without a ring. */
function planned(world: World, snapshot = readRealm(world, 1)): { ring: WallRing; ward: OuterWard | null } {
  const ring = WallRing.around(world, snapshot);
  expect(ring).not.toBeNull();
  return { ring: ring!, ward: new WardPlanner(world, snapshot, ring!).plan() };
}

/** The ward's pieces of `kind`. */
function pieces(ward: OuterWard, kind: ObjectKind): WardPiece[] {
  return ward.steps.filter((step) => step.type === 'piece').filter((piece) => piece.kind === kind);
}

/** How many tiles `from` reaches inside the ward's box, by straight and free diagonal steps, with every Gate shut. */
function reach(ring: WallRing, ward: OuterWard, from: TileCoord): { count: number; out: boolean; keep: boolean } {
  const shut = ({ tx, ty }: TileCoord): boolean => ring.holds(tx, ty) || ward.holds(tx, ty);
  const seen = new Set([`${from.tx},${from.ty}`]);
  const queue = [from];
  let [out, keep] = [false, false];
  for (const { tx, ty } of queue) {
    if (tx < ward.box.x0 || tx > ward.box.x1 || ty < ward.box.y0 || ty > ward.box.y1) return { count: queue.length, out: true, keep };
    keep ||= tx > ring.x0 && tx < ring.x1 && ty > ring.y0 && ty < ring.y1;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const next = { tx: tx + dx, ty: ty + dy };
      if (seen.has(`${next.tx},${next.ty}`) || shut(next)) continue;
      seen.add(`${next.tx},${next.ty}`);
      queue.push(next);
    }
  }
  return { count: queue.length, out, keep };
}

describe('WardPlanner', () => {
  // Slot 1's Keep centre is (94, 94); each enemy Keep below lies plainly on one side of it.
  const sides: ReadonlyArray<readonly [Facing, number, number]> = [['north', 92, 60], ['east', 120, 92], ['south', 92, 120], ['west', 60, 92]];
  for (const [side, tx, ty] of sides) {
    it(`facing ${side}: Towers, 8 Gates, and four sections with no way into each other but the Gates`, () => {
      const world = warWorld();
      const { ring, ward } = planned(world, enemyAt(world, tx, ty));
      expect(ring.side).toBe(side);
      expect(ward).not.toBeNull();
      const box = ward!.box;
      const gaps = [ring.x0 - box.x0, ring.y0 - box.y0, box.x1 - ring.x1, box.y1 - ring.y1];
      const gap = Math.min(...gaps);
      // Where slot 1's small home is too narrow for the preferred gap, one side takes the next.
      for (const each of gaps) expect(AI_CONFIG.wardGaps.slice(0, 2)).toContain(each);
      expect(gaps.filter((each) => each === AI_CONFIG.wardGaps[0]).length).toBeGreaterThanOrEqual(3);
      expect(pieces(ward!, ObjectKind.Tower)).toHaveLength(8); // the north-west corner lies outside slot 1's small home here
      expect(pieces(ward!, ObjectKind.Gate)).toHaveLength(8);
      expect(pieces(ward!, ObjectKind.Stairs)).toHaveLength(2);
      const middle = { tx: ring.x0 + 3, ty: ring.y0 + 3 };
      const yards = [{ ...middle, ty: box.y0 + 2 }, { ...middle, ty: box.y1 - 2 }, { ...middle, tx: box.x0 + 2 }, { ...middle, tx: box.x1 - 2 }];
      const found = yards.map((yard) => reach(ring, ward!, yard));
      for (const section of found) expect(section).toMatchObject({ out: false, keep: false });
      // The front and back yards run the castle's whole width, the side yards lie between them: no section is another's.
      const [width, between] = [box.x1 - box.x0 - 1, ring.x1 - ring.x0 - 1];
      const [end, beside] = side === 'north' || side === 'south' ? [found.slice(0, 2), found.slice(2)] : [found.slice(2), found.slice(0, 2)];
      for (const { count } of end) expect(count).toBeGreaterThan(width * (gap - 2));
      for (const { count } of beside) expect(count).toBeLessThanOrEqual(between * (Math.max(...gaps) - 1));
    });
  }

  it('starts with the front Gate in line with the inner one, then the Towers beside it', () => {
    const { ring, ward } = planned(warWorld());
    const [gate, one, two] = ward!.steps as readonly WardPiece[];
    expect(gate).toMatchObject({ kind: ObjectKind.Gate, tx: ring.gate.tx, ty: ward!.box.y0, facing: 'north' });
    expect([one!.kind, two!.kind]).toEqual([ObjectKind.Tower, ObjectKind.Tower]);
    expect(ward!.towers.slice(0, 2)).toEqual([one, two]);
    expect(ward!.passes(gate!.tx, gate!.ty)).toBe(true);
    expect(ward!.passes(one!.tx, one!.ty)).toBe(false);
  });

  it('moves one side out or in when a building stands where its wall would go', () => {
    const world = warWorld();
    const free = planned(world).ward!.box;
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: free.x1, ty: 93 }, 1)).toMatchObject({ ok: true });
    const { box } = planned(world).ward!;
    expect(box.x1).not.toBe(free.x1);
    expect([box.x0, box.y0, box.y1]).toEqual([free.x0, free.y0, free.y1]);
  });

  it('lets water stand in for the wall, and leaves out the Towers that would stand in it', () => {
    const world = warWorld();
    const { x0, x1, y1 } = planned(world).ward!.box;
    for (let ty = y1 - 1; ty <= y1 + 4; ty++) for (let tx = x0 - 3; tx <= x1 + 3; tx++) world.map.tiles[ty * world.map.width + tx] = TileType.Water;
    const { ward } = planned(world);
    expect(ward).not.toBeNull();
    expect(pieces(ward!, ObjectKind.Tower).length).toBeLessThan(8);
    for (const { tx, ty } of ward!.tiles()) expect(world.map.tileAt(tx, ty)).toBe(TileType.Grass);
  });

  it('is null when no side fits anywhere', () => {
    const world = warWorld();
    // Quarry ground carries no wall, but people walk over it.
    for (let tx = 100; tx <= 112; tx++) for (let ty = 85; ty <= 105; ty++) world.map.tiles[ty * world.map.width + tx] = TileType.Quarry;
    expect(planned(world).ward).toBeNull();
  });
});

describe('enemySide', () => {
  it('faces the home area of an enemy that has no Keep yet', () => {
    const world = warWorld();
    const area = world.homeAreas.find((home) => home.slot === 0)!;
    const snapshot = { ...readRealm(world, 1), enemyKeep: null };
    const keep = { ...snapshot.keep!, tx: area.cx + 60, ty: area.cy };
    expect(enemySide(world, { ...snapshot, keep })).toBe('west');
  });
});
