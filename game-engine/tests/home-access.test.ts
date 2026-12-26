import { describe, expect, it } from 'vitest';
import { Builder } from '../src/ai/builder';
import { keepsHomeOpen } from '../src/ai/home-access';
import { rallyPoint } from '../src/ai/rally-point';
import { readRealm } from '../src/ai/realm-snapshot';
import { SiteFinder } from '../src/ai/site-finder';
import { WallRing } from '../src/ai/wall-ring';
import { AI_CONFIG } from '../src/ai/ai-config';
import { Footprint } from '../src/sim/footprint';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { aiWorld } from './ai-world';
import { openSlot } from './match-world';

/** The pocket south-east of slot 1's Keep (92..95, 92..95) that `walledIn` leaves free: tx 95..96, ty 96..97. */
const POCKET = new Footprint(95, 96, 2, 2);

/**
 * Slot 1 with its opening done and every tile of the box 90..101 around its Keep a Wall, but
 * `POCKET` (the Keep's only free access tile is (95, 96)) and a one-tile lane from it south out of the box (tx 96,
 * ty 98..101). `gate`: a Gate of slot 1 (`'own'`) or of slot 0 (`'enemy'`) stands in the lane at (96, 101).
 */
function walledIn(gate: 'own' | 'enemy' | null = null): World {
  const world = aiWorld();
  openSlot(world, 1);
  for (let ty = 90; ty <= 101; ty++) {
    for (let tx = 90; tx <= 101; tx++) {
      const lane = tx === 96 && ty >= 98;
      if (POCKET.covers(tx, ty) || lane || world.objectAt(tx, ty) !== undefined) continue;
      world.spawn(ObjectKind.Wall, tx, ty);
    }
  }
  if (gate === 'enemy') world.spawn(ObjectKind.Gate, 96, 101); // spawned objects belong to slot 0
  if (gate === 'own') {
    const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.Gate, tx: 96, ty: 101, facing: 'north' }, 1);
    expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
  }
  return world;
}

describe('keepsHomeOpen', () => {
  it('protects the last worker entrance of standing and planned huts', () => {
    const world = aiWorld();
    openSlot(world, 1);
    const kind = ObjectKind.WoodcutterHut;
    const hut = Footprint.of(kind, 110, 110);
    const [door, ...edges] = [...hut.edgeNeighbours()];
    for (const tile of edges) world.spawn(ObjectKind.Wall, tile.tx, tile.ty);
    const block = new Footprint(door!.tx, door!.ty, 1, 1);
    expect(keepsHomeOpen(world, readRealm(world, 1), [hut], block)).toBe(false);
    expect(world.apply({ type: 'placeBuilding', kind, tx: 110, ty: 110 }, 1).ok).toBe(true);
    expect(keepsHomeOpen(world, readRealm(world, 1), [], block)).toBe(false);
  });

  it('refuses a footprint over the last way out of the Keep', () => {
    const world = walledIn();
    expect(keepsHomeOpen(world, readRealm(world, 1), [], POCKET)).toBe(false);
  });

  it('refuses a footprint that closes the lane further out', () => {
    const world = walledIn();
    expect(keepsHomeOpen(world, readRealm(world, 1), [], new Footprint(96, 102, 1, 1))).toBe(false);
  });

  it('allows a footprint away from the way out', () => {
    const world = walledIn();
    expect(keepsHomeOpen(world, readRealm(world, 1), [], Footprint.of(ObjectKind.Hovel, 110, 110))).toBe(true);
  });

  it('counts this think\'s planned footprints as built', () => {
    const world = walledIn();
    const snapshot = readRealm(world, 1);
    const lane = new Footprint(96, 99, 1, 1);
    expect(keepsHomeOpen(world, snapshot, [lane], Footprint.of(ObjectKind.Hovel, 110, 110))).toBe(true);
    expect(keepsHomeOpen(world, snapshot, [], lane)).toBe(false);
  });

  it('walks through an own Gate in the walls, but not through an enemy Gate', () => {
    const own = walledIn('own');
    expect(keepsHomeOpen(own, readRealm(own, 1), [], POCKET)).toBe(false);
    const enemy = walledIn('enemy');
    expect(keepsHomeOpen(enemy, readRealm(enemy, 1), [], POCKET)).toBe(true); // closed already: nothing to keep
  });

  it('refuses a footprint over the last access tile of an own Barracks', () => {
    const world = aiWorld();
    openSlot(world, 1);
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Barracks, tx: 110, ty: 110 }, 1).ok).toBe(true);
    // Walls on every edge neighbour of the Barracks (110..112) but its bottom-left one, (110, 113).
    for (const tile of Footprint.of(ObjectKind.Barracks, 110, 110).edgeNeighbours()) {
      if (tile.tx !== 110 || tile.ty !== 113) world.spawn(ObjectKind.Wall, tile.tx, tile.ty);
    }
    const snapshot = readRealm(world, 1);
    expect(keepsHomeOpen(world, snapshot, [], new Footprint(110, 113, 1, 1))).toBe(false);
    expect(keepsHomeOpen(world, snapshot, [], new Footprint(111, 114, 1, 1))).toBe(true);
  });

  it('refuses a footprint that shuts in the tile where a Barracks\' soldiers step out, though another side is open', () => {
    const world = aiWorld();
    openSlot(world, 1);
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Barracks, tx: 110, ty: 110 }, 1).ok).toBe(true);
    // Soldiers step out at (110, 113): walls around it but for the way west.
    for (const [tx, ty] of [[109, 114], [110, 114], [111, 114], [111, 113]] as const) world.spawn(ObjectKind.Wall, tx, ty);
    const snapshot = readRealm(world, 1);
    expect(keepsHomeOpen(world, snapshot, [], new Footprint(109, 113, 1, 1))).toBe(false);
    // Built over itself, they step out at the next free tile, (112, 113), which is open.
    expect(keepsHomeOpen(world, snapshot, [], new Footprint(110, 113, 1, 1))).toBe(true);
  });

  it('refuses a footprint that shuts soldiers in, or the place they gather', () => {
    const world = aiWorld();
    openSlot(world, 1);
    const rally = rallyPoint(world, readRealm(world, 1))!;
    // Walls on every tile around the rally point but the one west of it.
    for (let ty = rally.ty - 1; ty <= rally.ty + 1; ty++) {
      for (let tx = rally.tx - 1; tx <= rally.tx + 1; tx++) {
        const free = ty === rally.ty && tx <= rally.tx;
        if (!free) world.spawn(ObjectKind.Wall, tx, ty);
      }
    }
    const last = new Footprint(rally.tx - 1, rally.ty, 1, 1);
    expect(keepsHomeOpen(world, readRealm(world, 1), [], last)).toBe(false);
    expect(keepsHomeOpen(world, readRealm(world, 1), [], new Footprint(rally.tx, rally.ty, 1, 1))).toBe(true);
    world.spawnUnit(1, UnitKind.Spearman, rally.tx, rally.ty);
    expect(keepsHomeOpen(world, readRealm(world, 1), [], last)).toBe(false);
    expect(keepsHomeOpen(world, readRealm(world, 1), [], Footprint.of(ObjectKind.Hovel, 110, 110))).toBe(true);
  });

  it('does not blame a footprint for a hut that the reserved wall ring cuts off', () => {
    const world = aiWorld();
    openSlot(world, 1);
    const kind = ObjectKind.WoodcutterHut;
    expect(world.apply({ type: 'placeBuilding', kind, tx: 100, ty: 94 }, 1).ok).toBe(true);
    // The hut's one way in is (99, 94), on the ring's east side.
    for (const tile of Footprint.of(kind, 100, 94).edgeNeighbours()) {
      if (tile.tx !== 99 || tile.ty !== 94) world.spawn(ObjectKind.Wall, tile.tx, tile.ty);
    }
    const ring = new WallRing(88, 88, 99, 99, 'south', { tx: 93, ty: 99 }, []);
    const snapshot = readRealm(world, 1);
    expect(keepsHomeOpen(world, snapshot, [], null, ring)).toBe(false);
    expect(keepsHomeOpen(world, snapshot, [], Footprint.of(ObjectKind.Hovel, 110, 110), ring)).toBe(true);
  });

  it('allows any footprint when the way out is closed already (refusing all would only stop the builder)', () => {
    const world = walledIn();
    world.spawn(ObjectKind.Wall, 96, 101);
    expect(keepsHomeOpen(world, readRealm(world, 1), [], POCKET)).toBe(true);
  });
});

describe('the Builder near a closing site', () => {
  it('passes over the pocket that is the Keep\'s last way out and places the Hovel outside the walls', () => {
    const world = walledIn();
    expect(world.canPlace(ObjectKind.Hovel, POCKET.tx, POCKET.ty, 1).ok).toBe(true);
    const finder = new SiteFinder(1, 7);
    finder.newThink();
    const commands = new Builder(finder).place(
      world, readRealm(world, 1), [{ kind: ObjectKind.Hovel, reason: 'economy' }], world.economyOf(1)!,
      AI_CONFIG.levels.medium,
    );
    expect(commands.length).toBe(1);
    const command = commands[0]!;
    if (command.type !== 'placeBuilding') throw new Error(command.type);
    expect([command.tx, command.ty]).not.toEqual([POCKET.tx, POCKET.ty]);
    expect(world.apply(command, 1).ok).toBe(true);
    const keep = readRealm(world, 1).keep!;
    expect(world.accessTiles(keep.id)).toEqual([{ tx: 95, ty: 96 }]);
  });
});
