import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BuildingMeshFactory } from '../src/render/building-mesh-factory';
import { ROUND_TOWER_WALK, ROUND_TOWER_WALL_GAP } from '../src/render/buildings/round-tower-shape';
import { spotPlaces } from '../src/render/spot-places';
import { stepPosition } from '../src/render/step-position';
import { unitSpreadOffset } from '../src/render/unit-render-config';
import { wallJoins } from '../src/render/wall-joins';
import { COMBAT_CONFIG } from '../src/sim/combat-config';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { ownerWalkClass } from '../src/sim/owner-walk-class';
import type { Research } from '../src/sim/research';
import { RESOURCE_KINDS } from '../src/sim/resource-kind';
import { hitPointsAt } from '../src/sim/structure-levels';
import { TECHNOLOGIES, Technology } from '../src/sim/technology';
import { towerRoom } from '../src/sim/tower-kind';
import { UnitKind } from '../src/sim/unit-kind';
import { WalkClass } from '../src/sim/walk-rules';
import type { World } from '../src/sim/world';
import { combatWorld, run, runUntil } from './combat-world';

const archers = (world: World, n: number): number[] => Array.from({ length: n }, (_, i) => world.spawnUnit(0, UnitKind.Archer, 2, 2 + i).id);

/** How many of `spots` lie on each tile, highest first. */
function crowding(spots: readonly { readonly tx: number; readonly ty: number }[]): number[] {
  const counts = new Map<string, number>();
  for (const { tx, ty } of spots) counts.set(`${tx},${ty}`, (counts.get(`${tx},${ty}`) ?? 0) + 1);
  return [...counts.values()].sort((a, b) => b - a);
}

/** A tower of `kind` at (10, 10) with a wall running east from it and stairs up at its west side. */
function tower(kind: ObjectKind): World {
  const world = combatWorld();
  world.spawn(kind, 10, 10);
  for (let tx = 12; tx < 20; tx++) world.spawn(ObjectKind.Wall, tx, 10);
  world.spawn(ObjectKind.Stairs, 9, 10);
  return world;
}

describe('the round tower', () => {
  it('beats the square tower in health at every level and in room, costs more, and covers the same tiles', () => {
    const [square, round] = [OBJECT_KINDS[ObjectKind.Tower], OBJECT_KINDS[ObjectKind.RoundTower]];
    expect([round.width, round.height]).toEqual([square.width, square.height]);
    for (const level of [0, 1, 2]) expect(hitPointsAt(ObjectKind.RoundTower, level)).toBe(2 * hitPointsAt(ObjectKind.Tower, level));
    expect([towerRoom(ObjectKind.Tower), towerRoom(ObjectKind.RoundTower)]).toEqual([4, 8]);
    for (const kind of RESOURCE_KINDS) expect(round.cost[kind]).toBeGreaterThanOrEqual(square.cost[kind]);
  });

  it('can be built only once its technology is known', () => {
    const world = combatWorld();
    const place = { type: 'placeBuilding', kind: ObjectKind.RoundTower, tx: 10, ty: 10 } as const;
    expect(world.apply(place)).toEqual({ ok: false, reason: 'NotResearched' });
    (world.researchOf(0) as Research).finished.push(Technology.RoundTowers);
    expect(world.apply(place).ok).toBe(true);
    expect(TECHNOLOGIES[Technology.RoundTowers].needs).toBe(Technology.IronboundTowers);
  });

  it('takes eight soldiers of a group before the next go onto the wall, where a square one takes four', () => {
    for (const [kind, room] of [[ObjectKind.RoundTower, 8], [ObjectKind.Tower, 4]] as const) {
      const world = tower(kind);
      const on = world.moveSpots(archers(world, 12), 10, 11).filter(({ tx, ty }) => world.objectAt(tx, ty)?.kind === kind);
      expect(on).toHaveLength(room);
      expect(crowding(on)).toEqual(Array(4).fill(room / 4));
    }
  });

  it('gives a small group a tile each, and those who come later the places left', () => {
    const world = tower(ObjectKind.RoundTower);
    const [first, later] = [archers(world, 5), archers(world, 4)];
    expect(crowding(world.moveSpots(first.slice(0, 4), 10, 10))).toEqual([1, 1, 1, 1]);
    world.apply({ type: 'orderMove', unitIds: first, tx: 10, ty: 10 });
    const spots = world.moveSpots(later, 10, 10);
    expect(spots.filter(({ tx }) => tx < 12)).toHaveLength(3);
  });

  it('lets eight soldiers climb it, each standing apart from the others inside the battlements', () => {
    const world = tower(ObjectKind.RoundTower);
    const ids = archers(world, 8);
    const rings = spotPlaces(world, world.moveSpots(ids, 10, 10), 64);
    world.apply({ type: 'orderMove', unitIds: ids, tx: 10, ty: 10 });
    runUntil(world, () => ids.every((id) => world.unitById(id)!.order === 'idle'), 800);
    const at = ids.map((id) => {
      const out = new THREE.Vector3();
      expect(world.objectAt(world.unitById(id)!.tx, world.unitById(id)!.ty)?.kind).toBe(ObjectKind.RoundTower);
      expect(stepPosition(world, world.unitById(id)!, out)).toBe(true);
      out.x += unitSpreadOffset(id, 0);
      out.z += unitSpreadOffset(id, 1);
      return out;
    });
    for (const [i, a] of at.entries()) {
      expect(Math.hypot(a.x - 11, a.z - 11)).toBeLessThan(ROUND_TOWER_WALK);
      for (const b of at.slice(i + 1)) expect(a.distanceTo(b)).toBeGreaterThan(0.35);
      // The rings shown before the order lay where the soldiers then stand.
      expect(rings.some(({ x, y, z }) => a.distanceTo(new THREE.Vector3(x, y, z)) < 0.01)).toBe(true);
    }
    expect(rings).toHaveLength(8);
  });

  it('is reached like a square tower, and taken by enemies who hold its top', () => {
    const world = tower(ObjectKind.RoundTower);
    expect(world.walkClass(11, 11)).toBe(WalkClass.Lookout);
    expect(ownerWalkClass(world, 1)(11, 11)).toBe(WalkClass.Top);
    world.spawnUnit(1, UnitKind.Spearman, 10, 10);
    run(world, COMBAT_CONFIG.captureTicks);
    expect(world.objectAt(10, 10)?.owner).toBe(1);
  });

  it('is met by the walls beside it, and stays on its tiles with every improvement', () => {
    const world = tower(ObjectKind.RoundTower);
    expect(wallJoins(world, world.objectAt(12, 10)!)).toEqual({ west: ROUND_TOWER_WALL_GAP });
    for (const level of [0, 1, 2]) {
      const box = new THREE.Box3().setFromObject(new BuildingMeshFactory().create(ObjectKind.RoundTower, 'east', {}, undefined, 0, level));
      expect(Math.min(box.min.x, box.min.z)).toBeGreaterThanOrEqual(0);
      expect(Math.max(box.max.x, box.max.z)).toBeLessThanOrEqual(2);
    }
  });
});
