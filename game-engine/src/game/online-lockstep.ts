// The lockstep side of an online match, made when it starts: its commands and checksums sent over the session, in
// the order the game makes them, and everything recorded for the match log.
import * as Effect from 'effect/Effect';
import { BUILD_ID } from '../multiplayer/build-id';
import { type ChecksumReport, LockstepMatch } from '../multiplayer/lockstep-match';
import type { OnlineSession } from '../multiplayer/match-link';
import { MatchRecorder } from '../multiplayer/match-recorder';
import type { MatchStart } from '../multiplayer/protocol';
import type { WorldCommand } from '../sim/world-command';
import { GAME_CONFIG } from './game-config';

/** A started match's lockstep and its recorder. */
export interface OnlineLockstep {
  readonly match: LockstepMatch;
  readonly recorder: MatchRecorder;
}

/** The lockstep match for `start`, sending through `online`, with a recorder for its log. Call once the match starts. */
export function onlineLockstep(online: OnlineSession, start: MatchStart): OnlineLockstep {
  const recorder = new MatchRecorder({
    buildId: BUILD_ID,
    seed: start.seed,
    mapSize: GAME_CONFIG.mapSize,
    slot: start.yourSlot,
    settings: { ticksPerTurn: start.ticksPerTurn, inputDelayTurns: start.inputDelayTurns, checksumEveryTurns: start.checksumEveryTurns },
    players: start.players,
    computers: start.computers,
  });
  // runFork starts each call at once, so SignalR sends them in the order the game made them.
  const send = (call: Effect.Effect<void, { readonly message: string }>): void =>
    void Effect.runFork(call.pipe(Effect.catch((error) => Effect.sync(() => console.warn('Online call failed:', error.message)))));
  const outbox = {
    sendCommand: (command: WorldCommand): void => send(online.submit(start.matchId, command)),
    reportChecksum: (report: ChecksumReport): void => send(online.reportChecksum(start.matchId, report)),
  };
  return { match: new LockstepMatch(start, outbox, recorder), recorder };
}
