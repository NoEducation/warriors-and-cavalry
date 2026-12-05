// Dev-build aids for an online match, reached from the browser console as `window.__debug.match`.
import type { LockstepMatch } from '../multiplayer/lockstep-match';
import type { Game } from './game';

/** Readings the online match keeps itself, handed to the debug handle. */
export interface MatchReadings {
  readonly pingMs: () => number | null;
  readonly droppedCommands: () => number;
}

/** Puts `match`, played from `slot` in `game`, on `window.__debug.match` (dev builds; nothing without `__debug`). */
export function exposeMatchDebug(match: LockstepMatch, slot: number, game: Game, readings: MatchReadings): void {
  if (!window.__debug) return;
  window.__debug.match = {
    slot,
    get lastTurn(): number {
      return match.lastTurn;
    },
    get gateTick(): number {
      return match.gateTick;
    },
    get tickCount(): number {
      return game.tickCount;
    },
    get ticksBehind(): number {
      return match.gateTick - game.tickCount;
    },
    get lastChecksum(): { readonly tick: number; readonly checksum: number } | null {
      return match.lastChecksum;
    },
    get pingMs(): number | null {
      return readings.pingMs();
    },
    get heldTicks(): number {
      return match.heldTicks;
    },
    get maxBehind(): number {
      return match.maxBehind;
    },
    get droppedCommands(): number {
      return readings.droppedCommands();
    },
  };
}
