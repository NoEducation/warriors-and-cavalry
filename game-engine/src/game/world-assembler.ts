// Turns a world-generation result into the world and the terrain data to show: the cheap part, on the main thread.
import type { TerrainChunkData } from '../render/terrain-mesh-builder';
import { GameMap } from '../sim/game-map';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { MapGenerator } from '../sim/map-generator';
import type { Level } from '../sim/level';
import type { MatchSetup } from '../sim/match-setup';
import type { World } from '../sim/world';
import { GAME_CONFIG } from './game-config';
import type { MatchSeat } from '../sim/match-seat';
import { type ComputerSeat, type GameType, matchPlayers } from './game-type';
import type { WorldGenResult } from './world-gen-job';

/** A world ready to show: the simulation state, its terrain chunk data for `WorldView.showWorld`, and who the computer plays. */
export interface LoadedWorld {
  readonly world: World;
  readonly terrain: readonly TerrainChunkData[];
  readonly computers: readonly ComputerSeat[];
  /** The names of the people by slot, in an online match. */
  readonly names?: ReadonlyMap<number, string>;
}

export class WorldAssembler {
  private readonly generator = new MapGenerator();

  /**
   * Wraps `result`'s arrays in a map and makes its world, spawning the planned trees, as a match of game `type` (see
   * `matchPlayers`) whose opening lasts `openingTicks`, played from `homeSlot` (one of the match's players). `level` is
   * the raider strength of a raiders game, or the computer's without `seats`. `seats` say who starts where and in which team; the sites nobody
   * takes are then open land, and in a game against the computer the player holds the seat without one. A map without home areas gives a world without a match. Every slot starts with the same resources, so the worlds for
   * different home slots of one seed are the same world. Takes ownership of the arrays.
   */
  public assemble(
    result: WorldGenResult,
    openingTicks: number = GAME_CONFIG.openingTicks,
    type: GameType = 'raiders',
    homeSlot: number = 0,
    level: Level = 'medium',
    seats?: readonly MatchSeat[],
  ): LoadedWorld {
    const map = new GameMap(result.width, result.height, result.seed, result.heights, result.tiles);
    const { treeTiles, homeAreas } = result;
    if (type === 'peaceful') openingTicks = GAME_CONFIG.practiceMinutes[level] * 60 * TICKS_PER_SECOND;
    const { computers, ...match } = matchPlayers(type, homeAreas.length, level, seats);
    if (seats && type === 'computer') homeSlot = match.players.find((slot) => computers.every((seat) => seat.slot !== slot)) ?? homeSlot;
    const taken = seats ? homeAreas.filter((area) => match.players.includes(area.slot)) : homeAreas;
    const setup: MatchSetup | null = homeAreas.length > 0 ? { homeAreas: taken, homeSlot, openingTicks, ...match } : null;
    const world = this.generator.buildWorld({ map, treeTiles, homeAreas }, setup);
    return { world, terrain: result.terrain, computers };
  }
}
