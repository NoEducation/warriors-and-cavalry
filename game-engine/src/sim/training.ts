// Independent training queues for each player's barracks and siege workshops.
import { COMBAT_CONFIG } from './combat-config';
import type { MapObject } from './map-object';
import { ObjectKind } from './object-kind';
import type { Owner } from './owner';
import { type UnitKind, UNIT_KINDS } from './unit-kind';

/** Stable within one Barracks even when earlier recruits finish before a command arrives. */
export interface TrainingEntry {
  readonly id: number;
  readonly kind: UnitKind;
}

/** What a Barracks is training: the queued recruits, front first, and the ticks done on the front one. */
export interface TrainingQueueView {
  readonly entries: readonly TrainingEntry[];
  readonly nextId: number;
  readonly progress: number;
  /** The ticks the front one needs in this Barracks; 0 with nobody queued. */
  readonly needed: number;
}

/** One Barracks' queue, and the slot that owns the Barracks. */
interface Queue {
  barracks: MapObject;
  readonly owner: Owner;
  readonly entries: TrainingEntry[];
  nextId: number;
  progress: number;
}

/** How long an improved Barracks trains a soldier, in percent of the soldier's own time. */
const DRILL_YARD_PERCENT = 75;

/** The share of a soldier's training time a Barracks at `level` needs, in percent. */
export function trainingPercent(level = 0): number {
  return level > 0 ? DRILL_YARD_PERCENT : 100;
}

/** The ticks of training a soldier of `kind` needs in a Barracks at `level`. */
export function trainTicksAt(kind: UnitKind, level: number | undefined): number {
  return Math.floor((UNIT_KINDS[kind].trainTicks * trainingPercent(level)) / 100);
}

/** Steps a finished soldier of `kind`, owned by `owner`, out of `barracks`; false when it cannot (no free access tile). */
export type SoldierExit = (barracks: MapObject, kind: UnitKind, owner: Owner) => boolean;

export class Training {
  /** Queues by Barracks id; ids only increase, so insertion order is ascending id order. */
  private readonly queues = new Map<number, Queue>();

  /** Soldiers waiting in the queues of `owner`'s Barracks. */
  public queuedOf(owner: Owner): number {
    let count = 0;
    for (const queue of this.queues.values()) if (queue.owner === owner) count += queue.entries.length;
    return count;
  }

  /** The slot that owns Barracks `objectId`; undefined when it is not a standing Barracks. */
  public ownerOf(objectId: number): Owner | undefined {
    return this.queues.get(objectId)?.owner;
  }

  /** True when `objectId` is a standing Barracks. */
  public isBarracks(objectId: number): boolean {
    return this.queues.has(objectId);
  }

  /** The queue of Barracks `objectId`; null when it is not a standing Barracks. */
  public queue(objectId: number): TrainingQueueView | null {
    const queue = this.queues.get(objectId);
    if (!queue) return null;
    const front = queue.entries[0]?.kind;
    const needed = front === undefined ? 0 : trainTicksAt(front, queue.barracks.level);
    return { entries: [...queue.entries], nextId: queue.nextId, progress: queue.progress, needed };
  }

  /** Every standing Barracks' queue in ascending Barracks id order, as [id, queue]; for the checksum. */
  public *all(): Iterable<readonly [number, TrainingQueueView]> {
    for (const id of this.queues.keys()) yield [id, this.queue(id)!];
  }

  /** Call for every object added to the world: a Barracks gets an empty queue. */
  public buildingAdded(object: MapObject): void {
    if (object.kind !== ObjectKind.Barracks && object.kind !== ObjectKind.SiegeWorkshop) return;
    const owner = object.owner ?? 0;
    this.queues.set(object.id, { barracks: object, owner, entries: [], nextId: 1, progress: 0 });
  }

  /** Call when research has improved the standing building `object`: its queue goes on at the new pace. */
  public buildingImproved(object: MapObject): void {
    const queue = this.queues.get(object.id);
    if (queue) queue.barracks = object;
  }

  /** Call for every object removed from the world: a Barracks' queue is lost (nothing is refunded). */
  public buildingRemoved(object: MapObject): void {
    this.queues.delete(object.id);
  }

  /** True when Barracks `objectId` has room for one more in its queue. */
  public hasQueueRoom(objectId: number): boolean {
    const queue = this.queues.get(objectId);
    return queue !== undefined && queue.entries.length < COMBAT_CONFIG.queueLimit;
  }

  /** Adds `kind` to the back of Barracks `objectId`'s queue (paid for already); returns the queue's new length. */
  public enqueue(objectId: number, kind: UnitKind): number {
    const queue = this.queues.get(objectId);
    if (!queue) throw new RangeError(`no Barracks ${objectId}`);
    queue.entries.push({ id: queue.nextId++, kind });
    return queue.entries.length;
  }

  /** Removes one paid recruit, returning its kind for the refund. A stale id leaves the queue untouched. */
  public cancel(objectId: number, entryId: number): UnitKind | undefined {
    const queue = this.queues.get(objectId);
    if (!queue) return undefined;
    const index = queue.entries.findIndex((entry) => entry.id === entryId);
    if (index < 0) return undefined;
    if (index === 0) queue.progress = 0;
    return queue.entries.splice(index, 1)[0]!.kind;
  }

  /**
   * Advances every queue's front soldier by one tick, in ascending Barracks id order; a finished one steps out through
   * `exit`, or keeps its full progress and its place until `exit` lets it out.
   */
  public tick(exit: SoldierExit): void {
    for (const queue of this.queues.values()) {
      const front = queue.entries[0]?.kind;
      if (front === undefined) continue;
      const needed = trainTicksAt(front, queue.barracks.level);
      if (queue.progress < needed) queue.progress++;
      if (queue.progress < needed || !exit(queue.barracks, front, queue.owner)) continue;
      queue.entries.shift();
      queue.progress = 0;
    }
  }
}
