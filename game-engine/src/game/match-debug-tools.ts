// Dev-build aids for an online match, reached from the browser console as `window.__debug.match`.
import type { LockstepMatch } from '../multiplayer/lockstep-match';
import type { MatchLog } from '../multiplayer/match-log';
import type { Economy } from '../sim/economy';
import { ResourceKind, resources } from '../sim/resource-kind';
import type { World } from '../sim/world';
import type { Game } from './game';

/** Readings the online match keeps itself, handed to the debug handle. */
export interface MatchReadings {
  readonly pingMs: () => number | null;
  readonly droppedCommands: () => number;
  readonly log: () => MatchLog;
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
    desync: (): void => {
      if (window.__debug) desync(window.__debug.world);
    },
    matchLog: readings.log,
    downloadMatchLog: (): void => downloadMatchLog(readings.log()),
  };
}

/**
 * Makes this player's world differ from the others' on purpose: one wood more (or less, when the stores are full) for
 * the home slot, outside the commands. The checksums then differ and both players see "Out of sync". Dev builds only;
 * the one place game code changes a world directly.
 */
export function desync(world: World): void {
  const economy = world.economyOf(world.homeSlot) as Economy | null;
  if (economy && economy.add(ResourceKind.Wood, 1) === 0) economy.spend(resources(1, 0, 0));
}

/** Saves `log` as `match-<seed>-slot<slot>.json` through the browser's download. */
export function downloadMatchLog(log: MatchLog): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(log)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `match-${log.seed}-slot${log.slot}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
