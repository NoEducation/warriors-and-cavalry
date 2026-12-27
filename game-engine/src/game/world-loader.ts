// Makes worlds off the main thread: generates in the world-generation worker and assembles its result, or runs the
// job on the main thread where no worker runs (tests, a crashed worker).
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import type { Level } from '../sim/level';
import type { MatchSeat } from '../sim/match-seat';
import type { MapParams } from '../sim/map-generator';
import type { GameType } from './game-type';
import { nextPaint } from './next-paint';
import { type LoadedWorld, WorldAssembler } from './world-assembler';
import { type MapSketch, type WorldGenResult, WorldGenJob } from './world-gen-job';
import { type StageListener, WorldGenWorker } from './world-gen-worker';
import { messageOf, WorldGenFailed } from './world-gen-errors';

/** The world loader. */
export interface WorldLoaderShape {
  /**
   * Makes the world for `params` as a game of `type` at `level` (default Medium) played from `homeSlot` (default 0), with `seats` saying who starts where (see `WorldAssembler.assemble`),
   * calling `onStage` as each step starts: the slow part in the worker when it runs, else on the main thread after a paint. The same params and
   * type always give the same world, whatever the home slot.
   */
  readonly load: (
    params: MapParams,
    onStage: StageListener,
    type?: GameType,
    homeSlot?: number,
    level?: Level,
    seats?: readonly MatchSeat[],
  ) => Effect.Effect<LoadedWorld, WorldGenFailed>;
  /** Works out the map for `params` without making a world: its ground, forest and castle sites, for a chart. */
  readonly sketch: (params: MapParams) => Effect.Effect<MapSketch, WorldGenFailed>;
}

/** Runs `step`, turning anything it throws into a `WorldGenFailed`. */
function attempt<A>(step: () => A): Effect.Effect<A, WorldGenFailed> {
  return Effect.try({ try: step, catch: (error) => new WorldGenFailed({ message: messageOf(error) }) });
}

/** Runs the job on the main thread, after a paint so the loader is on screen during the freeze. */
function generateHere(params: MapParams, onStage: StageListener, sketch = false): Effect.Effect<WorldGenResult, WorldGenFailed> {
  return Effect.andThen(nextPaint, attempt(() => new WorldGenJob().run(params, onStage, sketch)));
}

const make: Effect.Effect<WorldLoaderShape, never, WorldGenWorker> = Effect.gen(function* () {
  const worker = yield* WorldGenWorker;
  const assembler = new WorldAssembler();
  return {
    load: (params, onStage, type = 'raiders', homeSlot = 0, level = 'medium', seats) =>
      worker.generate(params, onStage).pipe(
        Effect.catchTag('WorldGenWorkerUnavailable', () => generateHere(params, onStage)),
        Effect.tap(() => Effect.andThen(Effect.sync(() => onStage('assembling')), nextPaint)),
        Effect.flatMap((result) => attempt(() => assembler.assemble(result, undefined, type, homeSlot, level, seats))),
      ),
    sketch: (params) =>
      worker.generate(params, () => {}, true).pipe(Effect.catchTag('WorldGenWorkerUnavailable', () => generateHere(params, () => {}, true))),
  };
});

export class WorldLoader extends Context.Service<WorldLoader, WorldLoaderShape>()('WorldLoader') {
  /** The loader with its own world-generation worker, which lives as long as the layer. */
  public static readonly layer: Layer.Layer<WorldLoader> = Layer.effect(WorldLoader, make).pipe(Layer.provide(WorldGenWorker.layer));
}
