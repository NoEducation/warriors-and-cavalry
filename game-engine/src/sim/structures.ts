// The hit points of every standing building that can be attacked.
import type { MapObject } from './map-object';
import { fullHitPoints } from './structure-levels';

/** A building's current and full hit points. */
export interface HitPoints {
  readonly current: number;
  readonly max: number;
}

export class Structures {
  /** Current hit points by object id; ids only increase, so insertion order is ascending id order. */
  private readonly current = new Map<number, number>();
  /** Full hit points by object id. */
  private readonly full = new Map<number, number>();
  /** Damage by object id that has not yet added up to a whole hit point. */
  private readonly chips = new Map<number, number>();

  /** Call for every object added to the world: an attackable building starts at its full hit points. */
  public added(object: MapObject): void {
    const max = fullHitPoints(object);
    if (max === 0) return;
    this.current.set(object.id, max);
    this.full.set(object.id, max);
  }

  /** Call when research or an upgrade has improved the standing building `object`: it gains what its full hit points gain. */
  public improved(object: MapObject): void {
    const [current, before] = [this.current.get(object.id), this.full.get(object.id)];
    if (current === undefined || before === undefined) return;
    const max = fullHitPoints(object);
    this.current.set(object.id, current + max - before);
    this.full.set(object.id, max);
  }

  /** Brings the standing building `id` back to its full hit points; unknown ids change nothing. Call when it is repaired. */
  public restore(id: number): void {
    const max = this.full.get(id);
    if (max === undefined) return;
    this.current.set(id, max);
    this.chips.delete(id);
  }

  /** Call for every object removed from the world. */
  public removed(object: MapObject): void {
    this.current.delete(object.id);
    this.full.delete(object.id);
    this.chips.delete(object.id);
  }

  /** The building `id`'s hit points; null when it is not a standing attackable building. */
  public hitPoints(id: number): HitPoints | null {
    const current = this.current.get(id);
    const max = this.full.get(id);
    return current === undefined || max === undefined ? null : { current, max };
  }

  /** True when `id` is a standing building that can be attacked. */
  public has(id: number): boolean {
    return this.current.has(id);
  }

  /**
   * Takes one hit point from building `id` for every `hardness` of `amount` (not below 0); what is left over is kept
   * and counts towards the next one. Returns true when it has just fallen to 0, for the
   * caller to remove it. Unknown ids change nothing.
   */
  public damage(id: number, amount: number, hardness = 1): boolean {
    const current = this.current.get(id);
    if (current === undefined || current <= 0) return false;
    let taken = amount;
    if (hardness > 1) {
      const total = (this.chips.get(id) ?? 0) + amount;
      taken = Math.floor(total / hardness);
      this.chips.set(id, total - taken * hardness);
    }
    const left = Math.max(0, current - taken);
    this.current.set(id, left);
    return left === 0;
  }

  /** The damage building `id` has taken towards its next hit point; 0 for an untouched or unknown one. For the checksum. */
  public chipped(id: number): number {
    return this.chips.get(id) ?? 0;
  }

  /** Each damaged building (below its full hit points) as [id, hit points], in ascending id order. */
  public *damaged(): Iterable<readonly [number, number]> {
    for (const [id, hp] of this.current) {
      if (hp < (this.full.get(id) ?? 0)) yield [id, hp];
    }
  }
}
