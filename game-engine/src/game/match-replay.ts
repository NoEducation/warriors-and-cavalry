// Replays a match log offline: rebuilds the world for one slot from the log's seed, feeds it every turn the player
// received, and gives the checksums it reaches, to compare with the ones the player reported. Plain TypeScript, for
// Node tests (tests/match-replay.test.ts; `MATCH_LOG=<file>` replays a downloaded log).
import { type ChecksumReport, LockstepMatch } from '../multiplayer/lockstep-match';
import type { LockstepPacing } from '../multiplayer/lockstep-pace';
import type { MatchLog } from '../multiplayer/match-log';
import { matchSeats } from '../multiplayer/match-seats';
import type { Turn } from '../multiplayer/turn-buffer';
import { ComputerSeats } from './computer-seats';
import { GAME_CONFIG } from './game-config';
import { WorldAssembler } from './world-assembler';
import { WorldGenJob } from './world-gen-job';

/** Replays run every tick to the gate in one go: nothing owed or caught up. */
const NO_PACING: LockstepPacing = {
  owedTicks: 0,
  spareWindowTicks: 1,
  targetMargin: 0,
  rateGain: 0,
  minRate: 1,
  maxRate: 1,
  slackTicks: Infinity,
  catchUpTicks: 0,
};

/** Every turn of `log` in order, the empty ones it leaves out filled in. */
function allTurns(log: MatchLog): Turn[] {
  const withCommands = new Map(log.turns.map((turn) => [turn.number, turn]));
  return Array.from({ length: log.turnCount }, (_, number) => withCommands.get(number) ?? { number, commands: [] });
}

/**
 * Plays `log`'s match from `slot` (any of its players) as far as its turns go, and returns the checksum of every
 * checksum tick reached, by tick. Takes seconds: it makes the whole map.
 */
export function replayMatchLog(log: MatchLog, slot: number): ReadonlyMap<number, number> {
  const generated = new WorldGenJob().run({ seed: log.seed, width: log.mapSize, height: log.mapSize }, () => {});
  const { world, computers } = new WorldAssembler().assemble(generated, GAME_CONFIG.openingTicks, 'online', slot, undefined, matchSeats(log));
  const checksums = new Map<number, number>();
  const outbox = { sendCommand: (): void => {}, reportChecksum: (report: ChecksumReport): void => void checksums.set(report.tick, report.checksum) };
  const match = new LockstepMatch(log.settings, outbox);
  match.playComputers(new ComputerSeats(world, computers));
  for (const turn of allTurns(log)) match.receive(turn);
  match.run(world, match.gateTick - world.tickCount, NO_PACING);
  return checksums;
}

/** The first tick of `recorded` whose checksum `replayed` lacks or differs from; null when every one matches. */
export function firstDifference(recorded: readonly ChecksumReport[], replayed: ReadonlyMap<number, number>): number | null {
  for (const report of recorded) if (replayed.get(report.tick) !== report.checksum) return report.tick;
  return null;
}
