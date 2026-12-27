// What the player is told when an online match cannot start or ends, by its own rules or otherwise. Pure.
import type { TextPick } from '../i18n/messages';
import type { MatchEnd } from '../multiplayer/match-events';
import type { OutcomeView } from '../sim/world-command';
import { outcomeBanner } from '../ui/outcome-text';

/** Why an online match could not be played, as the steps before the game report it. */
export type OnlineFailure =
  | { readonly _tag: 'ServerUnreachable'; readonly message: string }
  | { readonly _tag: 'HubCallFailed'; readonly method: string; readonly message: string }
  | { readonly _tag: 'ProtocolBroken'; readonly message: string }
  | { readonly _tag: 'ConnectionLost'; readonly message: string }
  | { readonly _tag: 'WorldGenFailed'; readonly message: string };

/** What the end panel says: a short title and a sentence. */
export interface EndText {
  readonly title: TextPick;
  readonly detail: TextPick;
}

/** The title and sentence for an online match that ended with `end`. */
export function matchEndText(end: MatchEnd): EndText {
  switch (end.kind) {
    case 'decided':
      return decidedText(end.outcome);
    case 'desynced': {
      const { tick } = end;
      return { title: (m) => m.match.ends.outOfSync, detail: (m) => m.match.ends.outOfSyncDetail(tick) };
    }
    case 'opponentLeft': {
      const left = end.reason === 'left';
      return {
        title: (m) => m.match.ends.opponentLeft,
        detail: (m) => (left ? m.match.ends.opponentLeftDetail : m.match.ends.opponentDisconnectedDetail),
      };
    }
    case 'aborted':
      return abortedText(end.reason);
    case 'connectionLost':
      return { title: (m) => m.match.ends.connectionLost, detail: (m) => m.match.ends.connectionLostDetail };
    case 'protocolError':
      return { title: (m) => m.match.ends.versionProblem, detail: (m) => m.match.ends.versionProblemDetail };
  }
}

/**
 * The end the home slot sees in `outcome` once the match is decided for it (won, lost or drawn), or null while it
 * still plays. Call as the match runs, to notice the end the game's own rules reach.
 */
export function decidedEnd(outcome: OutcomeView, homeSlot: number): MatchEnd | null {
  const banner = outcomeBanner(outcome, homeSlot);
  if (!banner) return null;
  if (banner.kind === 'victory') return { kind: 'decided', outcome: 'victory' };
  return { kind: 'decided', outcome: outcome.phase === 'ended' && outcome.winners.length === 0 ? 'draw' : 'defeat' };
}

function decidedText(outcome: 'victory' | 'defeat' | 'draw'): EndText {
  switch (outcome) {
    case 'victory':
      return { title: (m) => m.match.ends.victory, detail: (m) => m.match.ends.victoryDetail };
    case 'defeat':
      return { title: (m) => m.match.ends.defeat, detail: (m) => m.match.ends.defeatDetail };
    case 'draw':
      return { title: (m) => m.match.ends.draw, detail: (m) => m.match.ends.drawDetail };
  }
}

function abortedText(reason: string): EndText {
  if (reason === 'ReadyTimeout') return { title: (m) => m.match.ends.cancelled, detail: (m) => m.match.ends.cancelledDetail };
  if (reason === 'ChecksumStalled') return { title: (m) => m.match.ends.stopped, detail: (m) => m.match.ends.stoppedDetail };
  return { title: (m) => m.match.ends.ended, detail: (m) => m.match.ends.endedDetail(reason) };
}

/** The sentence for an online match that could not start because of `failure`. */
export function onlineFailureText(failure: OnlineFailure): TextPick {
  switch (failure._tag) {
    case 'ServerUnreachable':
      return (m) => m.match.failures.unreachable;
    case 'HubCallFailed': {
      const { message, method } = failure;
      if (message.includes('ProtocolMismatch')) return (m) => m.match.failures.versions;
      // The server failed and closes the connection right after (docs/multiplayer-protocol.md, Refusals).
      if (message === 'ServerError') return (m) => m.match.ends.connectionLostDetail;
      if (message.includes('TooManyConnections')) return (m) => m.match.failures.tooManyConnections;
      if (message.includes('ServerFull')) return (m) => m.match.failures.serverFull;
      return (m) => m.match.failures.refused(method);
    }
    case 'ProtocolBroken':
      return (m) => m.match.ends.versionProblemDetail;
    case 'ConnectionLost':
      return (m) => m.match.ends.connectionLostDetail;
    case 'WorldGenFailed':
      return (m) => m.match.mapFailed;
  }
}
