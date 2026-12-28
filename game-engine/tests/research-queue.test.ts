import { describe, expect, it } from 'vitest';
import { Economy } from '../src/sim/economy';
import { ObjectKind } from '../src/sim/object-kind';
import { RESEARCH_QUEUE_LIMIT } from '../src/sim/research-queue';
import { RESOURCE_KINDS, ResourceKind, resources } from '../src/sim/resource-kind';
import { TECHNOLOGIES, Technology } from '../src/sim/technology';
import { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import type { CommandResult } from '../src/sim/world-command';
import { run } from './combat-world';
import { flatMatchMap, matchWorld } from './match-world';

/** A flat world with an upgraded keep at (22, 22) and, unless `poor`, full stores. */
function researchWorld(poor = false): World {
  const world = new World(flatMatchMap(), new Economy(resources(100, 100, 100)));
  const keep = world.spawn(ObjectKind.Keep, 22, 22);
  world.apply({ type: 'upgradeKeep', objectId: keep.id });
  if (!poor) fill(world);
  return world;
}

function fill(world: World): void {
  const economy = world.economy as Economy;
  for (const kind of RESOURCE_KINDS) economy.add(kind, economy.capacity(kind));
}

const queue = (world: World, technology: Technology): CommandResult => world.apply({ type: 'queueResearch', technology });
const unqueue = (world: World, technology: Technology): CommandResult => world.apply({ type: 'unqueueResearch', technology });

describe('the research queue', () => {
  it('starts each technology by itself, in order, the moment the one before it is finished', () => {
    const world = researchWorld();
    world.apply({ type: 'research', technology: Technology.SharpAxes });
    expect(queue(world, Technology.CropRotation)).toEqual({ ok: true, technology: Technology.CropRotation });
    queue(world, Technology.TemperedSpears);
    run(world, 299);
    expect(world.researchOf(0)).toMatchObject({ current: Technology.SharpAxes, queue: [Technology.CropRotation, Technology.TemperedSpears] });
    run(world, 1);
    expect(world.researchOf(0)).toMatchObject({ current: Technology.CropRotation, progress: 0, queue: [Technology.TemperedSpears] });
    run(world, 300);
    expect(world.researchOf(0)).toMatchObject({ current: Technology.TemperedSpears, queue: [], finished: [Technology.SharpAxes, Technology.CropRotation] });
  });

  it('pays for a technology when it starts, not when it is queued', () => {
    const world = researchWorld();
    world.apply({ type: 'research', technology: Technology.SharpAxes });
    const wood = world.economy.amount(ResourceKind.Wood);
    queue(world, Technology.CropRotation);
    run(world, 299);
    expect(world.economy.amount(ResourceKind.Wood)).toBe(wood);
    run(world, 1);
    expect(world.economy.amount(ResourceKind.Wood)).toBe(wood - TECHNOLOGIES[Technology.CropRotation].cost[ResourceKind.Wood]);
  });

  it('waits for the resources of the next one and does not let a cheaper one past it', () => {
    const world = researchWorld(true);
    const economy = world.economy as Economy;
    economy.spend(resources(economy.amount(ResourceKind.Wood), economy.amount(ResourceKind.Stone), 0));
    queue(world, Technology.StoneHoist);
    queue(world, Technology.HighWalls);
    economy.add(ResourceKind.Wood, 20);
    economy.add(ResourceKind.Stone, 60);
    run(world, 50);
    expect(world.researchOf(0)).toMatchObject({ current: null, queue: [Technology.StoneHoist, Technology.HighWalls] });
    fill(world);
    run(world, 1);
    expect(world.researchOf(0)).toMatchObject({ current: Technology.StoneHoist, queue: [Technology.HighWalls] });
  });

  it('takes a technology whose need is under way or queued before it, and no other', () => {
    const world = researchWorld();
    expect(queue(world, Technology.KeepCladding)).toEqual({ ok: false, reason: 'NeedsTechnology' });
    world.apply({ type: 'research', technology: Technology.KeepWalls });
    expect(queue(world, Technology.IronboundKeep)).toEqual({ ok: false, reason: 'NeedsTechnology' });
    expect(queue(world, Technology.KeepCladding).ok).toBe(true);
    expect(queue(world, Technology.IronboundKeep).ok).toBe(true);
  });

  it('refuses what is finished, under way, queued already, or one too many', () => {
    const world = researchWorld();
    world.apply({ type: 'research', technology: Technology.SharpAxes });
    expect(queue(world, Technology.SharpAxes)).toEqual({ ok: false, reason: 'AlreadyQueued' });
    run(world, 300);
    expect(queue(world, Technology.SharpAxes)).toEqual({ ok: false, reason: 'AlreadyResearched' });
    const list = [Technology.Sawpit, Technology.CropRotation, Technology.StoneHoist, Technology.DeepShafts, Technology.HighWalls];
    expect(list).toHaveLength(RESEARCH_QUEUE_LIMIT);
    for (const technology of list) expect(queue(world, technology).ok).toBe(true);
    expect(queue(world, Technology.Sawpit)).toEqual({ ok: false, reason: 'AlreadyQueued' });
    expect(queue(world, Technology.IronGates)).toEqual({ ok: false, reason: 'QueueFull' });
  });

  it('is closed without an upgraded keep and in the opening, and waits while the keep is gone', () => {
    const plain = matchWorld(null);
    plain.spawn(ObjectKind.Keep, 22, 22);
    expect(queue(plain, Technology.SharpAxes)).toEqual({ ok: false, reason: 'NeedsUpgradedKeep' });
    expect(queue(matchWorld(), Technology.SharpAxes)).toEqual({ ok: false, reason: 'NotDuringOpening' });
    const world = researchWorld();
    queue(world, Technology.SharpAxes);
    world.apply({ type: 'demolish', objectId: world.objectAt(22, 22)!.id });
    run(world, 20);
    expect(world.researchOf(0)).toMatchObject({ current: null, queue: [Technology.SharpAxes] });
    expect(unqueue(world, Technology.SharpAxes).ok).toBe(true);
  });

  it('drops a technology with everything queued that needs it, and nothing else', () => {
    const world = researchWorld();
    world.apply({ type: 'research', technology: Technology.SharpAxes });
    for (const id of [Technology.KeepWalls, Technology.CropRotation, Technology.KeepCladding, Technology.IronboundKeep]) queue(world, id);
    expect(unqueue(world, Technology.KeepWalls)).toEqual({ ok: true, technology: Technology.KeepWalls });
    expect(world.researchOf(0)?.queue).toEqual([Technology.CropRotation]);
    expect(unqueue(world, Technology.KeepWalls)).toEqual({ ok: false, reason: 'NotQueued' });
    expect(unqueue(world, Technology.SharpAxes)).toEqual({ ok: false, reason: 'NotQueued' });
  });

  it('lets a queued technology be researched at once, ahead of one that waits', () => {
    const world = researchWorld();
    queue(world, Technology.CropRotation);
    queue(world, Technology.SharpAxes);
    expect(world.apply({ type: 'research', technology: Technology.SharpAxes }).ok).toBe(true);
    expect(world.researchOf(0)).toMatchObject({ current: Technology.SharpAxes, queue: [Technology.CropRotation] });
  });

  it('is emptied when admin mode finishes everything', () => {
    const world = researchWorld();
    queue(world, Technology.SharpAxes);
    world.applyAdmin({ type: 'finishResearch' });
    run(world, 2);
    expect(world.researchOf(0)).toMatchObject({ current: null, queue: [] });
  });

  it('is part of the checksum, order included', () => {
    const [a, b] = [researchWorld(), researchWorld()];
    const empty = worldChecksum(a);
    queue(a, Technology.SharpAxes);
    expect(worldChecksum(a)).not.toBe(empty);
    queue(a, Technology.CropRotation);
    queue(b, Technology.CropRotation);
    queue(b, Technology.SharpAxes);
    expect(worldChecksum(a)).not.toBe(worldChecksum(b));
  });
});
