// Production jobs: which worker works at each producing building, and which buildings are skipped for a while.
import { JobDanger } from './job-danger';
import type { MapObject } from './map-object';
import { OBJECT_KINDS } from './object-kind';
import type { Peasant } from './peasant';
import { POPULATION_CONFIG } from './population-config';
import type { ProductionStatus } from './production';

export class Jobs {
  /** Producing buildings by id (ascending), each with its worker or null when vacant. */
  private readonly byBuilding = new Map<number, Peasant | null>();
  /** Ticks each skipped building stays skipped, by building id. */
  private readonly skipped = new Map<number, number>();
  /** The buildings whose worker was killed lately. */
  public readonly danger = new JobDanger();
  /** Jobs that have a worker. */
  private filled = 0;

  /** Number of jobs that have a worker. */
  public get filledCount(): number {
    return this.filled;
  }

  /** Every producing building's id (ascending) with its worker, or null while vacant. */
  public get workers(): ReadonlyMap<number, Peasant | null> {
    return this.byBuilding;
  }

  /** Call for every object added to the world: a producing building gets a vacant job. */
  public buildingAdded(object: MapObject): void {
    if (OBJECT_KINDS[object.kind].production) this.byBuilding.set(object.id, null);
  }

  /**
   * Call for every object removed from the world: forgets its job and returns its worker, if it had one, for the
   * caller to remove.
   */
  public buildingRemoved(object: MapObject): Peasant | null {
    const worker = this.byBuilding.get(object.id) ?? null;
    this.byBuilding.delete(object.id);
    this.skipped.delete(object.id);
    this.danger.forget(object.id);
    if (worker) this.filled--;
    return worker;
  }

  /** Counts every skipped or dangerous building down by one tick; one whose count reaches 0 is offered again. */
  public tick(): void {
    this.danger.tick();
    for (const [id, left] of this.skipped) {
      if (left <= 1) this.skipped.delete(id);
      else this.skipped.set(id, left - 1);
    }
  }

  /**
   * The buildings with no worker that are neither skipped nor waiting after a death, in ascending id order, those
   * still remembered as dangerous last.
   */
  public vacancies(): number[] {
    const ids: number[] = [];
    for (const [id, worker] of this.byBuilding) if (worker === null && !this.skipped.has(id)) ids.push(id);
    return this.danger.order(ids);
  }

  /** Gives the vacant job at its workplace to the new worker `peasant`. */
  public take(peasant: Peasant): void {
    this.byBuilding.set(peasant.workplaceId, peasant);
    this.filled++;
  }

  /** Skips the vacant building `buildingId` for `unreachableSkipTicks`: no worker could reach it from the Keep. */
  public skip(buildingId: number): void {
    this.skipped.set(buildingId, POPULATION_CONFIG.unreachableSkipTicks);
  }

  /** Frees the job of the worker `peasant`, if its workplace still stands. Call when it is removed. */
  public release(peasant: Peasant): void {
    const id = peasant.workplaceId;
    if (this.byBuilding.get(id) !== peasant) return;
    this.byBuilding.set(id, null);
    this.filled--;
  }

  /** The peasant working at `buildingId`, or null. */
  public worker(buildingId: number): Peasant | null {
    return this.byBuilding.get(buildingId) ?? null;
  }

  /** Ticks `buildingId` stays skipped by worker spawning; 0 when it is not skipped. */
  public skipTicks(buildingId: number): number {
    return this.skipped.get(buildingId) ?? 0;
  }

  /**
   * What `buildingId` shows, given its own production status `own`: `noWorker`, `workplaceDangerous` while it
   * waits after its worker was killed, `workerCannotReach` while skipped,
   * `workerOnTheWay` on the first walk to work, `workerFetching` while it walks for its building's input or carries it
   * back, `workerDelivering` while the worker is otherwise away, otherwise `own`.
   */
  public status(buildingId: number, own: ProductionStatus): ProductionStatus {
    const worker = this.worker(buildingId);
    if (!worker && this.danger.waits(buildingId)) return 'workplaceDangerous';
    if (!worker) return this.skipped.has(buildingId) ? 'workerCannotReach' : 'noWorker';
    if (worker.state === 'toWork') return 'workerOnTheWay';
    if (worker.state === 'toFetch') return 'workerFetching';
    if (worker.state === 'toWorkBack' && worker.load !== null && own === 'noInput') return 'workerFetching';
    if (worker.state === 'toStore' || worker.state === 'toWorkBack') return 'workerDelivering';
    return own;
  }
}
