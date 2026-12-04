// Makes worlds off the main thread: generates in the world-generation worker and assembles its result, or runs the
// job on the main thread where no worker runs (tests, a crashed worker).
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import type { MapParams } from '../sim/map-generator';
import type { GameType } from './game-type';
import { nextPaint } from './next-paint';
import { type LoadedWorld, WorldAssembler } from './world-assembler';
import { type WorldGenResult, WorldGenJob } from './world-gen-job';
import { type StageListener, WorldGenWorker } from './world-gen-worker';
import { messageOf, WorldGenFailed } from './world-gen-errors';

/** The world loader. */
export interface WorldLoaderShape {
  /**
   * Makes the world for `params` as a game of `type`, calling `onStage` as each step starts: the slow part in the
   * worker when it runs, else on the main thread after a paint. The same params and type always give the same world.
   */
  readonly load: (params: MapParams, onStage: StageListener, type?: GameType) => Effect.Effect<LoadedWorld, WorldGenFailed>;
}

/** Runs `step`, turning anything it throws into a `WorldGenFailed`. */
function attempt<A>(step: () => A): Effect.Effect<A, WorldGenFailed> {
  return Effect.try({ try: step, catch: (error) => new WorldGenFailed({ message: messageOf(error) }) });
}

/** Runs the job on the main thread, after a paint so the loader is on screen during the freeze. */
function generateHere(params: MapParams, onStage: StageListener): Effect.Effect<WorldGenResult, WorldGenFailed> {
  return Effect.andThen(nextPaint, attempt(() => new WorldGenJob().run(params, onStage)));
}

const make: Effect.Effect<WorldLoaderShape, never, WorldGenWorker> = Effect.gen(function* () {
  const worker = yield* WorldGenWorker;
  const assembler = new WorldAssembler();
  return {
    load: (params, onStage, type = 'raiders') =>
      worker.generate(params, onStage).pipe(
        Effect.catchTag('WorldGenWorkerUnavailable', () => generateHere(params, onStage)),
        Effect.tap(() => Effect.andThen(Effect.sync(() => onStage('assembling')), nextPaint)),
        Effect.flatMap((result) => attempt(() => assembler.assemble(result, undefined, type))),
      ),
  };
});

export class WorldLoader extends Context.Service<WorldLoader, WorldLoaderShape>()('WorldLoader') {
  /** The loader with its own world-generation worker, which lives as long as the layer. */
  public static readonly layer: Layer.Layer<WorldLoader> = Layer.effect(WorldLoader, make).pipe(Layer.provide(WorldGenWorker.layer));
}
