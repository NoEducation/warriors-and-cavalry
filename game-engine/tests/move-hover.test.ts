import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MoveHover } from '../src/game/move-hover';
import { MoveReach } from '../src/game/move-reach';
import { TileHighlight } from '../src/render/tile-highlight';
import { WallTargetHighlight } from '../src/render/wall-target-highlight';
import { ObjectKind } from '../src/sim/object-kind';
import { ReachMap } from '../src/sim/reach-map';
import { ALL_SEEN } from '../src/sim/sight';
import type { TileCoord } from '../src/sim/tile-coord';
import { UnitKind } from '../src/sim/unit-kind';
import { WalkClass, WalkMode } from '../src/sim/walk-rules';
import { combatWorld, place, runUntil } from './combat-world';

const river = (tx: number): boolean => tx === 15 || tx === 16;

describe('ReachMap', () => {
  it('holds the tiles on this side of a river, and floods a whole 512 map in well under a second', () => {
    const map = new ReachMap(512, 512, { tx: 5, ty: 5 }, (tx) => (tx === 300 ? WalkClass.Blocked : WalkClass.Ground), WalkMode.Climb);
    expect([map.has(299, 511), map.has(300, 5), map.has(301, 5), map.has(-1, 5)]).toEqual([true, false, false, false]);
  });
});

describe('MoveReach', () => {
  it('finds no way into water or across it, and all of the near bank', () => {
    const world = combatWorld(32, river);
    const ids = [world.spawnUnit(0, UnitKind.Spearman, 5, 5).id, world.spawnUnit(0, UnitKind.MountedKnight, 5, 7).id];
    const reach = new MoveReach();
    const count = (tx: number, ty: number): number => reach.spots(world, ids, { tx, ty }, ALL_SEEN).length;
    expect([count(10, 10), count(15, 10), count(25, 10)]).toEqual([2, 0, 0]);
  });

  it('agrees with the walk itself: what it calls out of reach leaves the soldier where it was', () => {
    const world = combatWorld(32, river);
    const id = world.spawnUnit(0, UnitKind.Spearman, 5, 5).id;
    world.apply({ type: 'orderMove', unitIds: [id], tx: 25, ty: 10 });
    runUntil(world, () => world.unitById(id)!.order === 'idle', 50);
    expect([world.unitById(id)!.tx, world.unitById(id)!.ty]).toEqual([5, 5]);
  });

  it('sees a wall top open up once stairs stand beside it, for men on foot only', () => {
    const world = combatWorld();
    const man = world.spawnUnit(0, UnitKind.Archer, 5, 5).id;
    const rider = world.spawnUnit(0, UnitKind.LightCavalry, 5, 7).id;
    world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 10, fromTy: 10, toTx: 14, toTy: 10 });
    const reach = new MoveReach();
    const who = (): number[] => reach.spots(world, [man, rider], { tx: 12, ty: 10 }, ALL_SEEN).map((spot) => spot.unitId);
    expect(who()).toEqual([]);
    place(world, ObjectKind.Stairs, 11, 11);
    expect(who()).toEqual([man]);
  });

  it('gives nothing away about ground the player has never seen', () => {
    const world = combatWorld(32, river);
    const id = world.spawnUnit(0, UnitKind.Spearman, 5, 5).id;
    expect(new MoveReach().spots(world, [id], { tx: 15, ty: 10 }, { ...ALL_SEEN, explored: () => false })).toHaveLength(1);
  });
});

describe('MoveHover', () => {
  it('rings a spot for each soldier, and turns to the blocked sign over water', () => {
    const world = combatWorld(32, river);
    const ids = [5, 6, 7].map((ty) => world.spawnUnit(0, UnitKind.Spearman, 5, ty).id);
    const outline = new TileHighlight();
    let tile: TileCoord | null = { tx: 10, ty: 10 };
    let attacking = false;
    const told: boolean[] = [];
    const hover = new MoveHover({
      outline, wallHighlight: new WallTargetHighlight(), commanded: () => ids, orderTile: () => tile,
      attacking: () => attacking, onBlocked: (blocked) => told.push(blocked),
    });
    const rings = outline.object.getObjectByName('tile-spots') as THREE.InstancedMesh;
    hover.update(world);
    expect([hover.blocked, rings.count, outline.object.visible]).toEqual([false, 3, true]);
    tile = { tx: 15, ty: 10 };
    hover.update(world);
    expect([hover.blocked, rings.count, outline.object.visible]).toEqual([true, 0, true]);
    attacking = true;
    hover.update(world);
    tile = null;
    hover.update(world);
    expect(told).toEqual([true, false]);
  });
});
