// Buildings whose worker was killed: each waits before a new worker is sent to it, longer when it happens again.
import { POPULATION_CONFIG } from './population-config';

/** How dangerous one building is; each number is whole ticks except `deaths`. */
export interface JobDangerView {
  /** Workers killed there since it was last forgotten. */
  readonly deaths: number;
  /** Ticks until a worker is sent again. */
  readonly wait: number;
  /** Ticks it stays remembered once the wait is over. */
  readonly memory: number;
}

export class JobDanger {
  private readonly dangers = new Map<number, JobDangerView>();

  /**
   * Call when the worker of `buildingId` is killed: the building waits, one step longer for each death it is remembered
   * for. Returns true for a repeat (the building was still remembered).
   */
  public killed(buildingId: number): boolean {
    const { dangerWaitTicks: waits, dangerMemoryTicks: memory } = POPULATION_CONFIG;
    const before = this.dangers.get(buildingId)?.deaths ?? 0;
    this.dangers.set(buildingId, { deaths: before + 1, wait: waits[Math.min(before, waits.length - 1)], memory });
    return before > 0;
  }

  /** Counts every wait, then every memory, down by one tick. Call once per tick. */
  public tick(): void {
    for (const [id, { deaths, wait, memory }] of this.dangers) {
      if (wait > 0) this.dangers.set(id, { deaths, wait: wait - 1, memory });
      else if (memory > 1) this.dangers.set(id, { deaths, wait, memory: memory - 1 });
      else this.dangers.delete(id);
    }
  }

  /** Whether no worker may be sent to `buildingId` yet. */
  public waits(buildingId: number): boolean {
    return (this.dangers.get(buildingId)?.wait ?? 0) > 0;
  }

  /** The vacant buildings `ids` in the order they get workers: the waiting ones left out, the remembered ones last. */
  public order(ids: readonly number[]): number[] {
    if (this.dangers.size === 0) return [...ids];
    const safe = ids.filter((id) => !this.dangers.has(id));
    return safe.concat(ids.filter((id) => this.dangers.has(id) && !this.waits(id)));
  }

  /** Call when `buildingId` is removed from the world. */
  public forget(buildingId: number): void {
    this.dangers.delete(buildingId);
  }

  /** The danger of `buildingId`, or null when nobody was killed there lately. */
  public view(buildingId: number): JobDangerView | null {
    return this.dangers.get(buildingId) ?? null;
  }
}
