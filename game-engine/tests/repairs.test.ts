import { describe, expect, it } from 'vitest';
import { BuildController } from '../src/game/build-controller';
import { senderFor } from '../src/game/command-sender';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { COMBAT_CONFIG } from '../src/sim/combat-config';
import type { MapObject } from '../src/sim/map-object';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { repairCost } from '../src/sim/repairs';
import { ResourceKind, resources } from '../src/sim/resource-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import type { WorldChange } from '../src/sim/world-command';
import { combatWorld, place } from './combat-world';
import { matchWorld, openSlotZero, warSetup, warWorld } from './match-world';
import { knowWalls } from './know-walls';

const RANGE = COMBAT_CONFIG.enemyNearbyRange;

/** Takes `amount` hit points from `object`, as blows would, without an enemy standing beside it. */
function damage(world: World, object: MapObject, amount: number): void {
  world['structures'].damage(object.id, amount);
}

const repair = (object: MapObject) => ({ type: 'repair', objectId: object.id }) as const;

describe('repair', () => {
  it('costs the lost share of the price, rounded up', () => {
    expect(repairCost(ObjectKind.Barracks, { current: 100, max: 200 })).toEqual(resources(20, 5, 0));
    expect(repairCost(ObjectKind.Barracks, { current: 199, max: 200 })).toEqual(resources(1, 1, 0));
    expect(repairCost(ObjectKind.Wall, { current: 1, max: 150 })).toEqual(resources(0, 2, 0));
  });

  it('restores full hit points, takes the cost once and tells the listeners', () => {
    const world = combatWorld();
    const tower = place(world, ObjectKind.Tower, 4, 4);
    damage(world, tower, 100);
    const changes: WorldChange[] = [];
    world.onChange((change) => changes.push(change));
    expect(world.canRepair(tower.id)).toEqual({ ok: true, cost: resources(0, 5, 0) });
    expect(world.apply(repair(tower))).toEqual({ ok: true, object: tower });
    expect(world.buildingHitPoints(tower.id)).toEqual({ current: 400, max: 400 });
    expect(world.economy.amount(ResourceKind.Stone)).toBe(75);
    expect(changes).toEqual([{ type: 'repaired', object: tower }]);
    expect(world.apply(repair(tower))).toEqual({ ok: false, reason: 'NotDamaged' });
  });

  it('refuses what is not there, another player\'s building, and a cost that cannot be paid', () => {
    const world = warWorld();
    const keep = world.objectAt(22, 22)!;
    damage(world, keep, 10);
    expect(world.apply({ type: 'repair', objectId: 999 })).toEqual({ ok: false, reason: 'UnknownObject' });
    expect(world.apply(repair(keep), 1)).toEqual({ ok: false, reason: 'NotYours' });
    const poor = combatWorld(32, () => false, 1, resources(0, 20, 0));
    const tower = place(poor, ObjectKind.Tower, 4, 4);
    damage(poor, tower, 100);
    expect(poor.apply(repair(tower))).toEqual({ ok: false, reason: 'NotEnoughResources' });
    expect(poor.buildingHitPoints(tower.id)?.current).toBe(300);
  });
});

describe('an enemy nearby', () => {
  it('stops building and repairing within range of the footprint, and not a tile farther', () => {
    for (const [gap, ok] of [[RANGE, false], [RANGE + 1, true]] as const) {
      const world = combatWorld();
      const tower = place(world, ObjectKind.Tower, 4, 4);
      damage(world, tower, 100);
      // The Tower covers tiles 4 and 5.
      world.spawnUnit(RAIDERS, UnitKind.Spearman, 5 + gap, 4);
      expect(world.canRepair(tower.id).ok).toBe(ok);
      expect(world.canPlace(ObjectKind.Tower, 4, 8).ok).toBe(ok);
      expect(world.apply(repair(tower)).ok).toBe(ok);
      if (!ok) expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 4, ty: 8 })).toEqual({ ok: false, reason: 'EnemyNearby' });
    }
  });

  it('is told last, and own soldiers do not count', () => {
    const world = combatWorld();
    place(world, ObjectKind.Tower, 4, 4);
    world.spawnUnit(0, UnitKind.Spearman, 8, 8);
    expect(world.canPlace(ObjectKind.Hovel, 8, 4).ok).toBe(true);
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 8, 8);
    expect(world.canPlace(ObjectKind.Hovel, 4, 4)).toEqual({ ok: false, reason: 'Occupied' });
  });

  it('counts another player\'s soldiers, but cannot keep a Keep from being placed in the opening', () => {
    const world = matchWorld(warSetup());
    world.spawnUnit(1, UnitKind.Spearman, 28, 28);
    openSlotZero(world);
    expect(world.canPlace(ObjectKind.Hovel, 30, 22)).toEqual({ ok: false, reason: 'EnemyNearby' });
  });
});

describe('a wall line over damaged walls', () => {
  it('repairs them, fills the gaps and skips the sound ones', () => {
    const world = knowWalls(combatWorld());
    const [hit, sound] = [place(world, ObjectKind.Wall, 5, 5), place(world, ObjectKind.Wall, 6, 5)];
    damage(world, hit, 60);
    const stone = world.economy.amount(ResourceKind.Stone);
    const preview = world.previewWallLine(ObjectKind.Wall, { tx: 5, ty: 5 }, { tx: 7, ty: 5 });
    expect(preview).toMatchObject({ placeable: [true, false, true], placedCount: 1, repairedCount: 1, cost: resources(0, 3, 0) });
    const line = { type: 'placeWallLine', kind: ObjectKind.Wall, fromTx: 5, fromTy: 5, toTx: 7, toTy: 5 } as const;
    expect(world.apply(line)).toEqual({ ok: true, placed: 1, repaired: 1, skipped: 1, unpaid: 0 });
    expect(world.economy.amount(ResourceKind.Stone)).toBe(stone - 3);
    expect(world.objectAt(5, 5)).toBe(hit);
    expect(world.objectAt(6, 5)).toBe(sound);
    expect(world.buildingHitPoints(hit.id)?.current).toBe(150);
    expect(world.apply(line)).toEqual({ ok: false, reason: 'Occupied' });
  });

  it('stops where the stone runs out, repairs included', () => {
    const world = knowWalls(combatWorld(32, () => false, 1, resources(0, 7, 0)));
    const walls = [5, 6].map((tx) => place(world, ObjectKind.Wall, tx, 5));
    for (const wall of walls) damage(world, wall, 100);
    // 3 stone left: one repair of 2, and 1 that pays for nothing.
    expect(world.apply({ type: 'placeWallLine', kind: ObjectKind.Wall, fromTx: 5, fromTy: 5, toTx: 7, toTy: 5 })).toEqual({ ok: true, placed: 0, repaired: 1, skipped: 0, unpaid: 2 });
    expect(world.economy.amount(ResourceKind.Stone)).toBe(1);
  });

  it('says an enemy is nearby', () => {
    const world = knowWalls(combatWorld());
    const wall = place(world, ObjectKind.Wall, 5, 5);
    damage(world, wall, 60);
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 9, 5);
    expect(world.apply({ type: 'placeWallLine', kind: ObjectKind.Wall, fromTx: 5, fromTy: 5, toTx: 5, toTy: 5 })).toEqual({ ok: false, reason: 'EnemyNearby' });
  });

  it('shows a damaged wall as buildable under the Wall tool, and notices an enemy during a drag', () => {
    const world = knowWalls(combatWorld());
    const wall = place(world, ObjectKind.Wall, 5, 5);
    const controller = new BuildController(() => {}, senderFor(new LocalInbox()));
    controller.selectTool({ type: 'build', kind: ObjectKind.Wall });
    const tile = { tx: 5, ty: 5 };
    expect(controller.preview(world, tile)?.ok).toBe(false);
    damage(world, wall, 60);
    expect(controller.preview(world, tile)?.ok).toBe(true);
    controller.startWallDrag(tile);
    expect(controller.wallDragPreview(world, tile)?.repairedCount).toBe(1);
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 14, 5);
    world.tick();
    expect(controller.wallDragPreview(world, tile)?.repairedCount).toBe(0);
  });
});
