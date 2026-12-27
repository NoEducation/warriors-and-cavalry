// The heavy part of making a world, as one job that runs in the world-generation worker (or on the main thread when
// there is none): terrain, forest plan and terrain chunk vertex data, returned as transferable typed arrays.
import type { Messages } from '../i18n/messages';
import { type TerrainChunkData, TerrainMeshBuilder } from '../render/terrain-mesh-builder';
import type { HomeArea } from '../sim/home-area';
import { MapGenerator, type MapParams } from '../sim/map-generator';

/** The steps of loading a world, in order, with the text the loader shows for each. */
export const WORLD_GEN_STAGES = Object.freeze({
  terrain: (m: Messages): string => m.match.stages.terrain,
  mesh: (m: Messages): string => m.match.stages.mesh,
  assembling: (m: Messages): string => m.match.stages.assembling,
});

export type WorldGenStage = keyof typeof WORLD_GEN_STAGES;

/** Everything the job computed for one map: plain data, safe to post between threads. */
export interface WorldGenResult extends MapParams {
  readonly heights: Float32Array;
  readonly tiles: Uint8Array;
  readonly treeTiles: Uint32Array;
  /** Plain objects, copied (not transferred) when posted. */
  readonly homeAreas: readonly HomeArea[];
  readonly terrain: readonly TerrainChunkData[];
}

/** A map without its terrain chunks: what a chart of it needs. */
export type MapSketch = Omit<WorldGenResult, 'terrain'>;

/** A request to the worker: make the map for `params`; replies carry the same `id`. */
export interface WorldGenRequest {
  readonly id: number;
  readonly params: MapParams;
  /** True to leave out the terrain chunks (`terrain` is then empty): enough to draw a chart, in a fraction of the time. */
  readonly sketch?: boolean;
}

/** A reply from the worker: a stage started, the finished result, or a failure. */
export type WorldGenReply =
  | { readonly type: 'stage'; readonly id: number; readonly stage: WorldGenStage }
  | { readonly type: 'done'; readonly id: number; readonly result: WorldGenResult }
  | { readonly type: 'error'; readonly id: number; readonly message: string };

export class WorldGenJob {
  private readonly generator = new MapGenerator();
  private readonly terrainBuilder = new TerrainMeshBuilder();

  /** Computes the map, forest plan and terrain chunk data (none for a `sketch`) for `params`, calling `onStage` as each step starts. */
  public run(params: MapParams, onStage: (stage: WorldGenStage) => void, sketch = false): WorldGenResult {
    onStage('terrain');
    const { map, treeTiles, homeAreas } = this.generator.generateLayout(params);
    if (!sketch) onStage('mesh');
    const terrain = sketch ? [] : this.terrainBuilder.buildData(map);
    const { width, height, seed, heights, tiles } = map;
    return { width, height, seed, heights, tiles, treeTiles, homeAreas, terrain };
  }

  /** The buffers of `result` to transfer (not copy) when posting it to another thread. */
  public transferables(result: WorldGenResult): ArrayBuffer[] {
    const arrays: ArrayBufferView[] = [result.heights, result.tiles, result.treeTiles];
    for (const chunk of result.terrain) arrays.push(...Object.values(chunk));
    return arrays.map((a) => a.buffer as ArrayBuffer);
  }
}
