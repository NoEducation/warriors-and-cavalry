// Soldiers, training and orders per player slot: a slot trains, orders and demolishes only what it owns.
import { describe, expect, it } from 'vitest';
import type { MapObject } from '../src/sim/map-object';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { RESOURCE_KINDS, ResourceKind } from '../src/sim/resource-kind';
import { UnitKind, UNIT_KINDS } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { openSlot, playingWorld } from './match-world';

interface TwoSlots {
  readonly world: World;
  readonly barracks0: MapObject;
  readonly barracks1: MapObject;
}

/** Both slots playing, each with a Barracks inside its own home area. */
function twoSlots(): TwoSlots {
  const world = playingWorld();
  openSlot(world, 1);
  const placed0 = world.apply({ type: 'placeBuilding', kind: ObjectKind.Barracks, tx: 32, ty: 22 });
  const placed1 = world.apply({ type: 'placeBuilding', kind: ObjectKind.Barracks, tx: 102, ty: 92 }, 1);
  if (!placed0.ok || !placed1.ok) throw new Error('barracks not placed');
  return { world, barracks0: placed0.object, barracks1: placed1.object };
}

function wood(world: World, slot: number): number {
  return world.economyOf(slot)?.amount(ResourceKind.Wood) ?? -1;
}

/** Every resource amount of `slot`, in resource order. */
function stores(world: World, slot: number): number[] {
  return RESOURCE_KINDS.map((kind) => world.economyOf(slot)?.amount(kind) ?? -1);
}

describe('the army per owner', () => {
  it('only lets the owner cancel and refunds that slot', () => {
    const { world, barracks1 } = twoSlots();
    const before = stores(world, 1);
    const barracksId = barracks1.id;
    world.apply({ type: 'trainUnit', barracksId, unitKind: UnitKind.Spearman }, 1);
    const cancel = { type: 'cancelTraining', barracksId, entryId: 1 } as const;
    expect(world.apply(cancel, 0)).toEqual({ ok: false, reason: 'NotYours' });
    expect(world.apply(cancel, 1)).toEqual({ ok: true, queued: 0 });
    expect(stores(world, 1)).toEqual(before);
  });

  it('slot 1 trains at its own Barracks and pays from its own stores', () => {
    const { world, barracks1 } = twoSlots();
    const wood0 = wood(world, 0);
    const wood1 = wood(world, 1);
    const result = world.apply({ type: 'trainUnit', barracksId: barracks1.id, unitKind: UnitKind.Spearman }, 1);
    expect(result.ok).toBe(true);
    expect(wood(world, 1)).toBe(wood1 - UNIT_KINDS[UnitKind.Spearman].cost[ResourceKind.Wood]);
    expect(wood(world, 0)).toBe(wood0);
  });

  it('slot 0 may not train at slot 1\'s Barracks', () => {
    const { world, barracks1 } = twoSlots();
    const wood0 = wood(world, 0);
    const wood1 = wood(world, 1);
    const result = world.apply({ type: 'trainUnit', barracksId: barracks1.id, unitKind: UnitKind.Spearman }, 0);
    expect(result).toEqual({ ok: false, reason: 'NotYours' });
    expect(wood(world, 0)).toBe(wood0);
    expect(wood(world, 1)).toBe(wood1);
    expect(world.trainingQueue(barracks1.id)?.entries).toEqual([]);
  });

  it('soldier room is per slot', () => {
    const { world, barracks0, barracks1 } = twoSlots();
    const room = world.soldiersOf(0).room;
    for (let i = 0; i < room; i++) world.spawnUnit(0, UnitKind.Spearman, 40, 40);
    expect(world.apply({ type: 'trainUnit', barracksId: barracks0.id, unitKind: UnitKind.Spearman }, 0)).toEqual({
      ok: false,
      reason: 'NoSoldierRoom',
    });
    expect(world.soldiersOf(1)).toEqual({ count: 0, room });
    expect(world.apply({ type: 'trainUnit', barracksId: barracks1.id, unitKind: UnitKind.Spearman }, 1).ok).toBe(true);
  });

  it('a trained soldier belongs to its Barracks\' owner', () => {
    const { world, barracks1 } = twoSlots();
    world.apply({ type: 'trainUnit', barracksId: barracks1.id, unitKind: UnitKind.Spearman }, 1);
    for (let i = 0; i < UNIT_KINDS[UnitKind.Spearman].trainTicks + 5; i++) world.tick();
    expect([...world.units()].some((unit) => unit.owner === 1)).toBe(true);
    expect(world.soldiersOf(1).count).toBe(1);
    expect(world.soldiersOf(0).count).toBe(0);
  });

  it('slot 0 may not order slot 1\'s soldiers', () => {
    const { world } = twoSlots();
    const mine = world.spawnUnit(0, UnitKind.Spearman, 40, 40);
    const theirs = world.spawnUnit(1, UnitKind.Spearman, 90, 90);
    const result = world.apply({ type: 'orderMove', unitIds: [mine.id, theirs.id], tx: 50, ty: 50 }, 0);
    expect(result).toEqual({ ok: false, reason: 'NotYours' });
    expect(world.unitById(theirs.id)?.order).toBe('idle');
    expect(world.unitById(mine.id)?.order).toBe('idle');
  });

  it('slot 0 may attack slot 1\'s soldier', () => {
    const { world } = twoSlots();
    const mine = world.spawnUnit(0, UnitKind.Spearman, 40, 40);
    const theirs = world.spawnUnit(1, UnitKind.Spearman, 90, 90);
    const result = world.apply({ type: 'orderAttack', unitIds: [mine.id], targetUnitId: theirs.id }, 0);
    expect(result).toEqual({ ok: true, ordered: 1 });
  });

  it('slot 0 may not attack its own soldier', () => {
    const { world } = twoSlots();
    const mine = world.spawnUnit(0, UnitKind.Spearman, 40, 40);
    const other = world.spawnUnit(0, UnitKind.Spearman, 41, 40);
    const result = world.apply({ type: 'orderAttack', unitIds: [mine.id], targetUnitId: other.id }, 0);
    expect(result).toEqual({ ok: false, reason: 'UnknownUnit' });
  });

  it('slot 0 may not demolish slot 1\'s building', () => {
    const { world, barracks1 } = twoSlots();
    const before0 = stores(world, 0);
    const before1 = stores(world, 1);
    const result = world.apply({ type: 'demolish', objectId: barracks1.id }, 0);
    expect(result).toEqual({ ok: false, reason: 'NotYours' });
    expect(world.objectById(barracks1.id)).toBe(barracks1);
    expect(stores(world, 0)).toEqual(before0);
    expect(stores(world, 1)).toEqual(before1);
  });

  it('raiders mode is unchanged', () => {
    const world = playingWorld();
    const mine = world.spawnUnit(0, UnitKind.Spearman, 40, 40);
    const raider = world.spawnUnit(RAIDERS, UnitKind.Spearman, 60, 60);
    const result = world.apply({ type: 'orderAttack', unitIds: [mine.id], targetUnitId: raider.id }, world.homeSlot);
    expect(result).toEqual({ ok: true, ordered: 1 });
  });
});
