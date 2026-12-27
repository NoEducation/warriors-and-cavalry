// The world-generation worker as a scoped service: started with its layer, terminated when the layer's scope closes.
// Each request waits for its reply by id; interrupting a request forgets it, and a crash fails every waiting request.
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import type * as Scope from 'effect/Scope';
import type { MapParams } from '../sim/map-generator';
import type { WorldGenReply, WorldGenRequest, WorldGenResult, WorldGenStage } from './world-gen-job';
import { WorldGenFailed, WorldGenWorkerUnavailable } from './world-gen-errors';

/** Called as each step of a load starts. */
export type StageListener = (stage: WorldGenStage) => void;

/** What a request to the worker ends with. */
export type WorkerGeneration = Effect.Effect<WorldGenResult, WorldGenFailed | WorldGenWorkerUnavailable>;

/** The world-generation worker. */
export interface WorldGenWorkerShape {
  /**
   * Makes the world data for `params` in the worker, calling `onStage` as each step starts; a `sketch` has no terrain chunks. Fails with
   * `WorldGenWorkerUnavailable` when no worker runs (or it crashed meanwhile), with `WorldGenFailed` when the job threw.
   */
  readonly generate: (params: MapParams, onStage: StageListener, sketch?: boolean) => WorkerGeneration;
}

/** A request waiting for its reply. */
interface WaitingRequest {
  readonly onStage: StageListener;
  readonly resume: (result: WorkerGeneration) => void;
}

const unavailable = (message: string): WorkerGeneration => Effect.fail(new WorldGenWorkerUnavailable({ message }));

const make: Effect.Effect<WorldGenWorkerShape, never, Scope.Scope> = Effect.gen(function* () {
  if (typeof Worker === 'undefined') return { generate: () => unavailable('this environment has no Worker') };
  const waiting = new Map<number, WaitingRequest>();
  let crash: string | null = null;
  let nextId = 1;
  const worker = yield* Effect.acquireRelease(
    Effect.sync(() => new Worker(new URL('./world-gen.worker.ts', import.meta.url), { type: 'module' })),
    (started) => Effect.sync(() => started.terminate()),
  );
  worker.onmessage = (event: MessageEvent<WorldGenReply>): void => {
    const reply = event.data;
    const request = waiting.get(reply.id);
    if (!request) return;
    if (reply.type === 'stage') return request.onStage(reply.stage);
    waiting.delete(reply.id);
    if (reply.type === 'done') request.resume(Effect.succeed(reply.result));
    else request.resume(Effect.fail(new WorldGenFailed({ message: reply.message })));
  };
  worker.onerror = (event: ErrorEvent): void => {
    crash = event.message || 'the world generation worker crashed';
    console.error('World generation worker failed; generating on the main thread.', crash);
    worker.terminate();
    for (const request of waiting.values()) request.resume(unavailable(crash));
    waiting.clear();
  };
  const generate = (params: MapParams, onStage: StageListener, sketch = false): WorkerGeneration =>
    Effect.suspend(() => {
      if (crash !== null) return unavailable(crash);
      return Effect.callback<WorldGenResult, WorldGenFailed | WorldGenWorkerUnavailable>((resume) => {
        const id = nextId++;
        waiting.set(id, { onStage, resume });
        const request: WorldGenRequest = { id, params, sketch };
        worker.postMessage(request);
        return Effect.sync(() => void waiting.delete(id));
      });
    });
  return { generate };
});

export class WorldGenWorker extends Context.Service<WorldGenWorker, WorldGenWorkerShape>()('WorldGenWorker') {
  /** Starts the worker where `Worker` exists; terminates it when the layer's scope closes. */
  public static readonly layer: Layer.Layer<WorldGenWorker> = Layer.effect(WorldGenWorker, make);
}
