import { describe, expect, it } from 'vitest';
import type { Economy } from '../src/sim/economy';
import { KEEP_CONFIG } from '../src/sim/keep-config';
import type { MapObject } from '../src/sim/map-object';
import { ObjectKind } from '../src/sim/object-kind';
import { ResourceKind } from '../src/sim/resource-kind';
import { standHeight, STAND_HEIGHTS } from '../src/sim/stand-height';
import { TECHNOLOGIES, Technology } from '../src/sim/technology';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { combatWorld, run } from './combat-world';

const STORED = [ResourceKind.Wood, ResourceKind.Stone, ResourceKind.Food, ResourceKind.Iron];

function fill(world: World): void {
  for (const kind of STORED) (world.economy as Economy).add(kind, 1000);
}

/** A world with an upgraded keep at (4, 4) and full stores; the gothic keep is researched when `researched`. */
function upgradedWorld(researched: boolean): { world: World; keep: MapObject } {
  const world = combatWorld();
  const { id } = world.spawn(ObjectKind.Keep, 4, 4);
  fill(world);
  world.apply({ type: 'upgradeKeep', objectId: id });
  for (const technology of researched ? [Technology.KeepWalls, Technology.GothicKeep] : []) {
    fill(world);
    expect(world.apply({ type: 'research', technology })).toMatchObject({ ok: true });
    run(world, TECHNOLOGIES[technology].ticks);
  }
  fill(world);
  return { world, keep: world.objectById(id)! };
}

describe('the gothic keep', () => {
  it('must be researched first, and costs nothing until then', () => {
    const { world, keep } = upgradedWorld(false);
    const wood = world.economy.amount(ResourceKind.Wood);
    expect(world.apply({ type: 'upgradeKeep', objectId: keep.id })).toEqual({ ok: false, reason: 'NotResearched' });
    expect(world.economy.amount(ResourceKind.Wood)).toBe(wood);
    expect(world.objectById(keep.id)).toBe(keep);
  });

  it('is built once from an upgraded keep, for its price, and is the last stage', () => {
    const { world, keep } = upgradedWorld(true);
    const stone = world.economy.amount(ResourceKind.Stone);
    expect(world.apply({ type: 'upgradeKeep', objectId: keep.id })).toMatchObject({ ok: true, object: { upgraded: true, gothic: true } });
    expect(world.economy.amount(ResourceKind.Stone)).toBe(stone - KEEP_CONFIG.gothicCost[ResourceKind.Stone]);
    fill(world);
    expect(world.apply({ type: 'upgradeKeep', objectId: keep.id })).toEqual({ ok: false, reason: 'CannotUpgradeKeep' });
  });

  it('adds health, room, storage and height, and takes them away when it is gone', () => {
    const { world, keep } = upgradedWorld(true);
    const [plain, before] = [world.economy.capacity(ResourceKind.Wood), worldChecksum(world)];
    world.apply({ type: 'upgradeKeep', objectId: keep.id });
    expect(worldChecksum(world)).not.toBe(before);
    expect(world.buildingHitPoints(keep.id)).toEqual({ current: 1500, max: 1500 });
    expect(world.soldiers.room).toBe(200);
    expect(world.economy.capacity(ResourceKind.Wood)).toBe(plain + 150);
    expect(standHeight(world, 4, 4)).toBeCloseTo(STAND_HEIGHTS.gothicTowerRoof);
    expect(standHeight(world, 7, 7)).toBeCloseTo(STAND_HEIGHTS.gothicTerrace);
    world.apply({ type: 'demolish', objectId: keep.id });
    expect(world.soldiers.room).toBe(100);
    expect(world.economy.capacity(ResourceKind.Wood)).toBe(plain - 300);
  });

  it('keeps gaining from the technologies of every keep', () => {
    const { world, keep } = upgradedWorld(true);
    world.apply({ type: 'upgradeKeep', objectId: keep.id });
    fill(world);
    world.apply({ type: 'research', technology: Technology.KeepCladding });
    run(world, TECHNOLOGIES[Technology.KeepCladding].ticks);
    expect(world.buildingHitPoints(keep.id)).toEqual({ current: 1800, max: 1800 });
  });
});
