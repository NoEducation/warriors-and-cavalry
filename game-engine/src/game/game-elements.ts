// What Game is given from outside: the page elements it uses and where its worlds come from.
import type * as Effect from 'effect/Effect';
import type { GameAudio } from './game-audio';
import type { PageRenderer } from './page-renderer';
import type { LoadedWorld } from './world-assembler';

/** The page elements the game draws into and builds its widgets in. */
export interface GameElements {
  readonly canvas: HTMLCanvasElement;
  readonly hudRoot: HTMLElement;
  readonly resourceRoot: HTMLElement;
  readonly buildBarRoot: HTMLElement;
  /** The page's one renderer, drawing into `canvas`. */
  readonly renderer: PageRenderer;
  /** The page's one sound, playing the menu and every match. */
  readonly audio: GameAudio;
}

/**
 * Loads the world for `seed` (showing progress meanwhile) and passes it to `show`; ends once the load is over,
 * whether it worked or not (a failure is shown to the player, so it never fails).
 */
export type WorldSource = (seed: number, show: (loaded: LoadedWorld) => void) => Effect.Effect<void>;
