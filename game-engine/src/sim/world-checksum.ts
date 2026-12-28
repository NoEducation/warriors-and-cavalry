// Cheap fingerprint of a whole world, for comparing worlds (e.g. between peers).
import { feedAnimals } from './animal-checksum';
import { feedArmy } from './army-checksum';
import { FACINGS } from './facing';
import { feedInt32, feedTiles } from './checksum-feed';
import type { CaptureHold } from './captures';
import { keepStage } from './keep-stage';
import type { MapObject } from './map-object';
import { feedMatch } from './match-checksum';
import { PEASANT_STATES, type PeasantView } from './peasant-view';
import { RESOURCE_KINDS } from './resource-kind';
import type { World } from './world';

import { FNV_OFFSET_BASIS, feedBytes } from './checksum-feed';

/**
 * 32-bit FNV-1a over the bytes of the map's `heights` and `tiles`, then (as little-endian int32) the tick count,
 * for each player slot in slot order the slot, then its resources' amounts and capacities in `RESOURCE_KINDS` order,
 * each object in id order (see `feedObject`),
 * each producing building's cycle progress (and, for one that takes an input, whether it holds it) in id order, the id and remaining skip ticks of each building skipped by
 * worker spawning in id order, the id, deaths, wait and memory of each building whose worker was killed lately in id order, the id and ticks left of each stump in id order, the id and rounds taken of each
 * chopped tree in id order, each peasant in ascending id order (see `feedPeasant`), the id the next peasant will get, then the army (see `feedArmy`), then the animals (see
 * `feedAnimals`), then the match (see `feedMatch`), then the holds on Gates and Towers (see `feedCaptures`),
 * then the research (see `feedResearch`).
 * Use to compare worlds cheaply, e.g. between peers.
 */
export function worldChecksum(world: World): number {
  const { heights, tiles } = world.map;
  let hash = feedBytes(FNV_OFFSET_BASIS, new Uint8Array(heights.buffer, heights.byteOffset, heights.byteLength));
  hash = feedBytes(hash, tiles);
  hash = feedInt32(hash, world.tickCount);
  for (const slot of world.players) {
    const economy = world.economyOf(slot)!;
    hash = feedInt32(hash, slot);
    for (const kind of RESOURCE_KINDS) {
      hash = feedInt32(hash, economy.amount(kind));
      hash = feedInt32(hash, economy.capacity(kind));
    }
  }
  for (const object of world.objects()) hash = feedObject(hash, object);
  for (const object of world.objects()) {
    const production = world.productionState(object.id);
    if (!production) continue;
    hash = feedInt32(hash, production.progress);
    if (production.holdsInput !== undefined) hash = feedInt32(hash, production.holdsInput ? 1 : 0);
  }
  for (const object of world.objects()) {
    const skip = world.jobSkipTicks(object.id);
    if (skip > 0) hash = feedInt32(feedInt32(hash, object.id), skip);
  }
  for (const object of world.objects()) {
    const danger = world.jobDanger(object.id);
    if (!danger) continue;
    for (const value of [object.id, danger.deaths, danger.wait, danger.memory]) hash = feedInt32(hash, value);
  }
  for (const object of world.objects()) {
    const left = world.stumpTicksLeft(object.id);
    if (left > 0) hash = feedInt32(feedInt32(hash, object.id), left);
  }
  for (const object of world.objects()) {
    const chops = world.treeChopsTaken(object.id);
    if (chops > 0) hash = feedInt32(feedInt32(hash, object.id), chops);
  }
  for (const p of world.peasants()) hash = feedPeasant(hash, p);
  hash = feedInt32(hash, world.nextPeasantId);
  return feedResearch(feedCaptures(feedMatch(feedAnimals(feedArmy(hash, world), world), world), world.captureHolds()), world) >>> 0;
}

/** Feeds nothing without holds (so worlds without one hash as before), else their count and each id, holder, ticks. */
export function feedCaptures(hash: number, holds: Iterable<CaptureHold>): number {
  const list = [...holds];
  if (list.length === 0) return hash;
  hash = feedInt32(hash, list.length);
  for (const [id, holder, ticks] of list) hash = feedInt32(feedInt32(feedInt32(hash, id), holder), ticks);
  return hash;
}

/** Feeds, for each slot with any research (so worlds without it hash as before), the slot, its finished technologies, the current one (0 for none) and its progress, then, if any are queued, their count and each of them. */
export function feedResearch(hash: number, world: World): number {
  for (const slot of world.players) {
    const { finished, current, progress, queue } = world.researchOf(slot)!;
    if (finished.length === 0 && current === null && queue.length === 0) continue;
    for (const value of [slot, finished.length, ...finished, current ?? 0, progress]) hash = feedInt32(hash, value);
    if (queue.length > 0) for (const value of [queue.length, ...queue]) hash = feedInt32(hash, value);
  }
  return hash;
}

/** Feeds `object`'s id, kind, tx, ty, facing (its index in `FACINGS`, -1 without one) and owner (-1 without one). */
export function feedObject(hash: number, object: MapObject): number {
  hash = feedInt32(hash, object.id);
  hash = feedInt32(hash, object.kind);
  hash = feedInt32(hash, object.tx);
  hash = feedInt32(hash, object.ty);
  hash = feedInt32(hash, object.facing === undefined ? -1 : FACINGS.indexOf(object.facing));
  if (object.upgraded) hash = feedInt32(hash, keepStage(object));
  if (object.level) hash = feedInt32(hash, object.level);
  return feedInt32(hash, object.owner ?? -1);
}

/**
 * Everything a later tick reads of peasant `p`: id, owner, state index, tx, ty, nextTx, nextTy, step progress, step ticks,
 * load resource (-1 for none) and amount, workplace id, delivery target id (0 for none), tree id (0 for none), wait
 * ticks, path index, the tiles still ahead on its path (count, then each tx and ty), its walk mode and hit points.
 */
export function feedPeasant(hash: number, p: PeasantView): number {
  hash = feedInt32(feedInt32(hash, p.id), p.owner);
  hash = feedInt32(hash, PEASANT_STATES.indexOf(p.state));
  hash = feedInt32(hash, p.tx);
  hash = feedInt32(hash, p.ty);
  hash = feedInt32(hash, p.nextTx);
  hash = feedInt32(hash, p.nextTy);
  hash = feedInt32(hash, p.stepProgress);
  hash = feedInt32(hash, p.stepTicks);
  hash = feedInt32(hash, p.load ? p.load.resource : -1);
  hash = feedInt32(hash, p.load ? p.load.amount : 0);
  hash = feedInt32(hash, p.workplaceId);
  hash = feedInt32(hash, p.targetId ?? 0);
  hash = feedInt32(hash, p.treeId ?? 0);
  hash = feedInt32(hash, p.waitTicks);
  hash = feedInt32(hash, p.pathIndex);
  hash = feedTiles(hash, p.path, p.pathIndex);
  return feedInt32(feedInt32(hash, p.walkMode), p.hitPoints);
}
