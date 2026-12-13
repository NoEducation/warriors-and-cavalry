// Turns a world-generation result into the world and the terrain data to show: the cheap part, on the main thread.
import type { TerrainChunkData } from '../render/terrain-mesh-builder';
import { GameMap } from '../sim/game-map';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { MapGenerator } from '../sim/map-generator';
import type { Level } from '../sim/level';
import type { MatchSetup } from '../sim/match-setup';
import type { World } from '../sim/world';
import { GAME_CONFIG } from './game-config';
import { type GameType, matchPlayers } from './game-type';
import type { WorldGenResult } from './world-gen-job';

/** A world ready to show: the simulation state and its terrain chunk data for `WorldView.showWorld`. */
export interface LoadedWorld {
  readonly world: World;
  readonly terrain: readonly TerrainChunkData[];
}

export class WorldAssembler {
  private readonly generator = new MapGenerator();

  /**
   * Wraps `result`'s arrays in a map and makes its world, spawning the planned trees, as a match of game `type` (see
   * `matchPlayers`) whose opening lasts `openingTicks`, played from `homeSlot` (one of the match's players). `level` is
   * the raider strength of a raiders game. A map without home areas gives a world without a match. Every slot starts with the same resources, so the worlds for
   * different home slots of one seed are the same world. Takes ownership of the arrays.
   */
  public assemble(
    result: WorldGenResult,
    openingTicks: number = GAME_CONFIG.openingTicks,
    type: GameType = 'raiders',
    homeSlot: number = 0,
    level: Level = 'medium',
  ): LoadedWorld {
    const map = new GameMap(result.width, result.height, result.seed, result.heights, result.tiles);
    const { treeTiles, homeAreas } = result;
    if (type === 'peaceful') openingTicks = GAME_CONFIG.practiceMinutes[level] * 60 * TICKS_PER_SECOND;
    const setup: MatchSetup | null =
      homeAreas.length > 0 ? { homeAreas, homeSlot, openingTicks, ...matchPlayers(type, homeAreas.length, level) } : null;
    const world = this.generator.buildWorld({ map, treeTiles, homeAreas }, setup);
    return { world, terrain: result.terrain };
  }
}
