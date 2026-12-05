// What the player is told when an online match cannot start or ends before its own rules end it. Pure.
import type { MatchEnd } from '../multiplayer/match-events';

/** Why an online match could not be played, as the steps before the game report it. */
export type OnlineFailure =
  | { readonly _tag: 'ServerUnreachable'; readonly message: string }
  | { readonly _tag: 'HubCallFailed'; readonly method: string; readonly message: string }
  | { readonly _tag: 'ProtocolBroken'; readonly message: string }
  | { readonly _tag: 'ConnectionLost'; readonly message: string }
  | { readonly _tag: 'WorldGenFailed'; readonly message: string };

/** The sentence for an online match that ended with `end`. */
export function matchEndText(end: MatchEnd): string {
  switch (end.kind) {
    case 'desynced':
      return `The two games went out of sync (tick ${end.tick}). The match cannot go on.`;
    case 'opponentLeft':
      return end.reason === 'left' ? 'Your opponent left the match.' : 'Your opponent lost their connection.';
    case 'aborted':
      return end.reason === 'ReadyTimeout' ? 'Your opponent never got ready.' : `The server ended the match (${end.reason}).`;
    case 'connectionLost':
      return 'The connection to the game server was lost.';
    case 'protocolError':
      return 'The server sent something this game does not understand.';
  }
}

/** The sentence for an online match that could not start because of `failure`. */
export function onlineFailureText(failure: OnlineFailure): string {
  switch (failure._tag) {
    case 'ServerUnreachable':
      return 'The game server could not be reached.';
    case 'HubCallFailed':
      return failure.message.includes('ProtocolMismatch')
        ? 'This game and the server are different versions.'
        : `The server refused: ${failure.method}.`;
    case 'ProtocolBroken':
      return 'The server sent something this game does not understand.';
    case 'ConnectionLost':
      return 'The connection to the game server was lost.';
    case 'WorldGenFailed':
      return 'The map could not be made.';
  }
}
