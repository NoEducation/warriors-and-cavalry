// The charts of the lobby's maps: makes the map of a seed in the worker, without a world, and hands it to the lobby.
import * as Duration from 'effect/Duration';
import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import { GameMap } from '../sim/game-map';
import type { MapChart } from '../ui/seat-map';
import { GAME_CONFIG } from './game-config';
import type { WorldLoaderShape } from './world-loader';

/** How long a seed must stay the same before its map is made, so typing one does not make a map per digit. */
const SETTLE_TIME = Duration.millis(250);

export class MapCharts {
  private fiber: Fiber.Fiber<void> | null = null;

  /** Charts of the maps `loader` makes. */
  public constructor(private readonly loader: WorldLoaderShape) {}

  /**
   * Makes the chart of `seed`'s map and hands it to `show`, or null when it failed. Gives up the chart asked for before,
   * whose `show` is then never called; with `seed` null that is all it does.
   */
  public readonly chart = (seed: number | null, show: (chart: MapChart | null) => void): void => {
    if (this.fiber) Effect.runFork(Fiber.interrupt(this.fiber));
    this.fiber = seed === null ? null : Effect.runFork(this.make(seed, show));
  };

  private make(seed: number, show: (chart: MapChart | null) => void): Effect.Effect<void> {
    const size = GAME_CONFIG.mapSize;
    return Effect.sleep(SETTLE_TIME).pipe(
      Effect.andThen(this.loader.sketch({ seed, width: size, height: size })),
      Effect.matchEffect({
        onSuccess: ({ width, height, heights, tiles, treeTiles, homeAreas }) =>
          Effect.sync(() => show({ map: new GameMap(width, height, seed, heights, tiles), treeTiles, homeAreas })),
        onFailure: (error) =>
          Effect.sync(() => {
            console.info('No chart of the map:', error);
            show(null);
          }),
      }),
    );
  }
}
