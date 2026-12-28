// What each production building without a worker at work is waiting for, and when its next worker comes. Read by the
// UI only; it changes nothing.
import type { Happiness } from './happiness';
import type { Jobs } from './jobs';
import type { Peasant } from './peasant';
import { POPULATION_CONFIG } from './population-config';

/** Why a building has nobody at work yet. */
export type WorkerWaitReason =
  /** Its worker is next, or in the queue, to set out from the Keep. */
  | 'coming'
  /** Its worker is walking to it for the first time. */
  | 'onTheWay'
  /** Every home is full, also for the buildings before it in the queue. */
  | 'noHousing'
  | 'noKeep'
  /** An enemy stands near the Keep's door, so nobody comes out. */
  | 'unsafe'
  /** Its worker, or a new one from the Keep, finds no way. */
  | 'cutOff'
  /** Its worker was killed lately. */
  | 'dangerous';

/** One building's wait. */
export interface WorkerWait {
  readonly reason: WorkerWaitReason;
  /**
   * Ticks until its worker sets out (`coming`, `dangerous`), arrives (`onTheWay`) or tries the way again (`cutOff`), as
   * things stand now; null while nothing but a change in the kingdom ends the wait.
   */
  readonly ticks: number | null;
}

/** The realm's state the forecast is made from. */
export interface ForecastSource {
  readonly jobs: Jobs;
  readonly happiness: Happiness;
  readonly hasKeep: boolean;
  /** How many more workers the homes have room for. */
  readonly room: number;
  /** Whether `worker` waits because it found no way. */
  readonly isStranded: (worker: Peasant) => boolean;
}

/**
 * The wait of every building of the realm `source` whose worker is missing, cut off or on its first walk, by building
 * id. The arrivals are played ahead in the order `Population` makes them: the queue first, then the buildings that
 * still wait out a killed worker. Happiness and housing are taken as they are now.
 */
export function forecastWorkers(source: ForecastSource): Map<number, WorkerWait> {
  const { jobs, happiness, hasKeep } = source;
  const waits = new Map<number, WorkerWait>();
  const recovering: number[] = [];
  for (const [id, worker] of jobs.workers) {
    if (worker) {
      if (source.isStranded(worker)) waits.set(id, { reason: 'cutOff', ticks: worker.waitTicks });
      else if (worker.state === 'toWork') waits.set(id, { reason: 'onTheWay', ticks: walkTicksLeft(worker) });
    } else if (jobs.danger.waits(id)) recovering.push(id);
    else if (jobs.skipTicks(id) > 0) waits.set(id, { reason: 'cutOff', ticks: jobs.skipTicks(id) });
  }
  const dangerWait = (id: number): number => jobs.danger.view(id)?.wait ?? 0;
  recovering.sort((a, b) => dangerWait(a) - dangerWait(b) || a - b);
  let room = source.room;
  let next = happiness.remaining;
  for (const id of [...jobs.vacancies(), ...recovering]) {
    if (!hasKeep) waits.set(id, { reason: 'noKeep', ticks: null });
    else if (room <= 0) waits.set(id, { reason: 'noHousing', ticks: null });
    else if (happiness.unsafe) waits.set(id, { reason: 'unsafe', ticks: null });
    else {
      const ticks = Math.max(1, next, dangerWait(id));
      waits.set(id, { reason: dangerWait(id) > 0 ? 'dangerous' : 'coming', ticks });
      next = ticks + happiness.interval;
      room--;
    }
  }
  return waits;
}

/** Ticks `worker` still walks on its present way over the ground. */
function walkTicksLeft(worker: Peasant): number {
  const { straightStepTicks, diagonalStepTicks } = POPULATION_CONFIG;
  let ticks = worker.stepTicks - worker.stepProgress;
  let { nextTx: tx, nextTy: ty } = worker;
  for (let i = worker.pathIndex; i < worker.path.length; i++) {
    const step = worker.path[i];
    ticks += step.tx !== tx && step.ty !== ty ? diagonalStepTicks : straightStepTicks;
    ({ tx, ty } = step);
  }
  return ticks;
}
