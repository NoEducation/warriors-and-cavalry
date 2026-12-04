import { describe, expect, it } from '@effect/vitest';
import * as Effect from 'effect/Effect';
import { afterEach, beforeEach, vi } from 'vitest';
import { TerrainMeshBuilder } from '../src/render/terrain-mesh-builder';
import { MapGenerator } from '../src/sim/map-generator';
import { worldChecksum } from '../src/sim/world-checksum';
import { type LoadedWorld, WorldAssembler } from '../src/game/world-assembler';
import { type WorldGenReply, type WorldGenRequest, type WorldGenStage, WORLD_GEN_STAGES, WorldGenJob } from '../src/game/world-gen-job';
import { WorldGenFailed } from '../src/game/world-gen-errors';
import { WorldLoader } from '../src/game/world-loader';

const params = { seed: 11, width: 80, height: 72 };

describe('WorldGenJob', () => {
  it('reports every stage but the last, in order', () => {
    const stages: WorldGenStage[] = [];
    new WorldGenJob().run(params, (s) => stages.push(s));
    expect([...stages, 'assembling']).toEqual(Object.keys(WORLD_GEN_STAGES));
  });

  it('lists each array buffer once for transfer', () => {
    const job = new WorldGenJob();
    const result = job.run(params, () => {});
    const buffers = job.transferables(result);
    expect(new Set(buffers).size).toBe(buffers.length);
    expect(buffers).toHaveLength(3 + result.terrain.length * 3);
  });

  it('assembles, after a structured clone, into the world MapGenerator.generate makes, with matching terrain', () => {
    const result = new WorldGenJob().run(params, () => {});
    const { world, terrain } = new WorldAssembler().assemble(structuredClone(result));
    const expected = new MapGenerator().generate(params);
    expect(worldChecksum(world)).toBe(worldChecksum(expected));
    expect(terrain).toEqual(new TerrainMeshBuilder().buildData(expected.map));
  });
});

/** How the stand-in worker behaves: run the job and answer, report the job's failure, or crash. */
type WorkerMode = 'answer' | 'fail' | 'crash';

/** A stand-in for the browser's Worker that runs the real job on a later task, as the real worker would. */
class StandInWorker {
  public static mode: WorkerMode = 'answer';
  public static started = 0;
  public static terminated = 0;
  public onmessage: ((event: { data: WorldGenReply }) => void) | null = null;
  public onerror: ((event: { message: string }) => void) | null = null;

  public constructor() {
    StandInWorker.started++;
  }

  public postMessage({ id, params }: WorldGenRequest): void {
    setTimeout(() => {
      if (StandInWorker.mode === 'crash') return this.onerror?.({ message: 'boom' });
      if (StandInWorker.mode === 'fail') return this.onmessage?.({ data: { type: 'error', id, message: 'no land' } });
      const result = new WorldGenJob().run(params, (stage) => this.onmessage?.({ data: { type: 'stage', id, stage } }));
      this.onmessage?.({ data: { type: 'done', id, result } });
    }, 0);
  }

  public terminate(): void {
    StandInWorker.terminated++;
  }
}

/** Loads `params` with a fresh loader, collecting the stages; the loader's worker is released afterwards. */
function loadWith(stages: WorldGenStage[]): Effect.Effect<LoadedWorld, WorldGenFailed> {
  const load = Effect.gen(function* () {
    const loader = yield* WorldLoader;
    return yield* loader.load(params, (s) => stages.push(s));
  });
  return Effect.provide(load, WorldLoader.layer);
}

const expectedChecksum = (): number => worldChecksum(new MapGenerator().generate(params));

describe('WorldLoader without a worker', () => {
  it.effect('loads the world MapGenerator.generate makes and reports every stage in order', () =>
    Effect.gen(function* () {
      const stages: WorldGenStage[] = [];
      const { world } = yield* loadWith(stages);
      expect(worldChecksum(world)).toBe(expectedChecksum());
      expect(stages).toEqual(Object.keys(WORLD_GEN_STAGES));
    }),
  );
});

describe('WorldLoader with a worker', () => {
  beforeEach(() => {
    StandInWorker.mode = 'answer';
    StandInWorker.started = 0;
    StandInWorker.terminated = 0;
    vi.stubGlobal('Worker', StandInWorker);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.effect('loads through the worker, reports every stage, and terminates the worker with the layer', () =>
    Effect.gen(function* () {
      const stages: WorldGenStage[] = [];
      const { world } = yield* loadWith(stages);
      expect(worldChecksum(world)).toBe(expectedChecksum());
      expect(stages).toEqual(Object.keys(WORLD_GEN_STAGES));
      expect([StandInWorker.started, StandInWorker.terminated]).toEqual([1, 1]);
    }),
  );

  it.effect('generates on the main thread when the worker crashes', () =>
    Effect.gen(function* () {
      StandInWorker.mode = 'crash';
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { world } = yield* loadWith([]);
      expect(worldChecksum(world)).toBe(expectedChecksum());
      expect(errors).toHaveBeenCalledOnce();
      errors.mockRestore();
    }),
  );

  it.effect('fails with WorldGenFailed when the job fails in the worker', () =>
    Effect.gen(function* () {
      StandInWorker.mode = 'fail';
      const error = yield* Effect.flip(loadWith([]));
      expect(error).toEqual(new WorldGenFailed({ message: 'no land' }));
    }),
  );
});
