// The Barracks: their training queues and the soldier room they give their owners.
import { COMBAT_CONFIG } from './combat-config';
import type { MapObject } from './map-object';
import { OBJECT_KINDS } from './object-kind';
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
}

/** One Barracks' queue, and the slot that owns the Barracks. */
interface Queue {
  readonly barracks: MapObject;
  readonly owner: Owner;
  readonly entries: TrainingEntry[];
  nextId: number;
  progress: number;
}

/** Steps a finished soldier of `kind`, owned by `owner`, out of `barracks`; false when it cannot (no free access tile). */
export type SoldierExit = (barracks: MapObject, kind: UnitKind, owner: Owner) => boolean;

export class Training {
  /** Queues by Barracks id; ids only increase, so insertion order is ascending id order. */
  private readonly queues = new Map<number, Queue>();
  /** The room each owner's standing Barracks give, by owner. */
  private readonly rooms = new Map<Owner, number>();

  /** Soldiers `owner` may have, trained and queued: the room its standing Barracks give. */
  public roomOf(owner: Owner): number {
    return this.rooms.get(owner) ?? 0;
  }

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
    return queue ? { entries: [...queue.entries], nextId: queue.nextId, progress: queue.progress } : null;
  }

  /** Every standing Barracks' queue in ascending Barracks id order, as [id, queue]; for the checksum. */
  public *all(): Iterable<readonly [number, TrainingQueueView]> {
    for (const [id, queue] of this.queues) yield [id, queue];
  }

  /** Call for every object added to the world: a Barracks gets an empty queue and adds its room to its owner's. */
  public buildingAdded(object: MapObject): void {
    const { soldierRoom } = OBJECT_KINDS[object.kind];
    if (soldierRoom === 0) return;
    const owner = object.owner ?? 0;
    this.queues.set(object.id, { barracks: object, owner, entries: [], nextId: 1, progress: 0 });
    this.rooms.set(owner, this.roomOf(owner) + soldierRoom);
  }

  /** Call for every object removed from the world: a Barracks' queue is lost (nothing is refunded). */
  public buildingRemoved(object: MapObject): void {
    const queue = this.queues.get(object.id);
    if (!queue) return;
    this.queues.delete(object.id);
    this.rooms.set(queue.owner, this.roomOf(queue.owner) - OBJECT_KINDS[object.kind].soldierRoom);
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
      const needed = UNIT_KINDS[front].trainTicks;
      if (queue.progress < needed) queue.progress++;
      if (queue.progress < needed || !exit(queue.barracks, front, queue.owner)) continue;
      queue.entries.shift();
      queue.progress = 0;
    }
  }
}
