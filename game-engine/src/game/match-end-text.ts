// What the player is told when an online match cannot start or ends, by its own rules or otherwise. Pure.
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
  readonly title: string;
  readonly detail: string;
}

/** The title and sentence for an online match that ended with `end`. */
export function matchEndText(end: MatchEnd): EndText {
  switch (end.kind) {
    case 'decided':
      return decidedText(end.outcome);
    case 'desynced':
      return { title: 'Out of sync', detail: `The two games went out of sync (tick ${end.tick}). The match cannot go on.` };
    case 'opponentLeft':
      return {
        title: 'Opponent left',
        detail: end.reason === 'left' ? 'Your opponent left the match.' : 'Your opponent lost their connection.',
      };
    case 'aborted':
      return abortedText(end.reason);
    case 'connectionLost':
      return { title: 'Connection lost', detail: 'The connection to the game server was lost.' };
    case 'protocolError':
      return { title: 'Version problem', detail: 'The server sent something this game does not understand.' };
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
  return { kind: 'decided', outcome: outcome.phase === 'ended' && outcome.winner === null ? 'draw' : 'defeat' };
}

function decidedText(outcome: 'victory' | 'defeat' | 'draw'): EndText {
  switch (outcome) {
    case 'victory':
      return { title: 'Victory', detail: 'Victory! The rival keep has fallen' };
    case 'defeat':
      return { title: 'Defeat', detail: 'Your keep has fallen.' };
    case 'draw':
      return { title: 'Draw', detail: 'Draw: no castle stands' };
  }
}

function abortedText(reason: string): EndText {
  if (reason === 'ReadyTimeout') return { title: 'Match cancelled', detail: 'Your opponent never got ready.' };
  if (reason === 'ChecksumStalled') {
    return { title: 'Match stopped', detail: 'One of the games stopped checking in with the server, so the match was stopped.' };
  }
  return { title: 'Match ended', detail: `The server ended the match (${reason}).` };
}

/** The sentence for an online match that could not start because of `failure`. */
export function onlineFailureText(failure: OnlineFailure): string {
  switch (failure._tag) {
    case 'ServerUnreachable':
      return 'The game server could not be reached.';
    case 'HubCallFailed':
      if (failure.message.includes('ProtocolMismatch')) return 'This game and the server are different versions.';
      // The server failed and closes the connection right after (docs/multiplayer-protocol.md, Refusals).
      if (failure.message === 'ServerError') return 'The connection to the game server was lost.';
      if (failure.message.includes('TooManyConnections')) return 'Too many connections from your network. Close another tab and try again.';
      if (failure.message.includes('ServerFull')) return 'The server is full right now. Try again later.';
      return `The server refused: ${failure.method}.`;
    case 'ProtocolBroken':
      return 'The server sent something this game does not understand.';
    case 'ConnectionLost':
      return 'The connection to the game server was lost.';
    case 'WorldGenFailed':
      return 'The map could not be made.';
  }
}
