// The server's messages about one running match, decoded and handed to the game: its turns, and how it ended.
import * as Effect from 'effect/Effect';
import type * as Scope from 'effect/Scope';
import type { HubSession } from './hub-connection';
import {
  DesyncNoticeSchema,
  MatchAbortedNoticeSchema,
  type PlayerLeftNotice,
  PlayerLeftNoticeSchema,
  type TurnClosed,
  TurnClosedSchema,
} from './protocol';

/**
 * How an online match ended: decided by its own rules (`decided`, seen by the game, never sent by the server), or for
 * one of the reasons the server or the connection gives.
 */
export type MatchEnd =
  | { readonly kind: 'decided'; readonly outcome: 'victory' | 'defeat' | 'draw' }
  | { readonly kind: 'desynced'; readonly tick: number }
  | { readonly kind: 'opponentLeft'; readonly reason: 'left' | 'disconnected' }
  | { readonly kind: 'aborted'; readonly reason: string }
  | { readonly kind: 'connectionLost'; readonly reason: string }
  | { readonly kind: 'protocolError'; readonly reason: string };

/** Who hears a match's messages: each turn as it arrives, a player leaving the others behind, and the match's end (possibly more than once). */
export interface MatchEvents {
  readonly onTurn: (turn: TurnClosed) => void;
  /** A player left and the others play on; a later turn takes their castle out. */
  readonly onLeft: (notice: PlayerLeftNotice) => void;
  readonly onEnd: (end: MatchEnd) => void;
}

/**
 * Hands match `matchId`'s turns and end from `hub` to `events` for as long as the scope lasts: `TurnClosed`,
 * `Desynced`, `PlayerLeft`, `MatchAborted`, a message that does not decode, and the connection closing. Messages of
 * another match are ignored.
 */
export function matchEvents(hub: HubSession, matchId: string, events: MatchEvents): Effect.Effect<void, never, Scope.Scope> {
  const malformed = (reason: string): void => events.onEnd({ kind: 'protocolError', reason });
  const ours = <A extends { readonly matchId: string }>(handle: (message: A) => void) => (message: A): void => {
    if (message.matchId === matchId) handle(message);
  };
  return Effect.gen(function* () {
    yield* hub.on('TurnClosed', TurnClosedSchema, ours(events.onTurn), malformed);
    yield* hub.on('Desynced', DesyncNoticeSchema, ours((notice) => events.onEnd({ kind: 'desynced', tick: notice.tick })), malformed);
    yield* hub.on(
      'PlayerLeft',
      PlayerLeftNoticeSchema,
      ours((notice) => (notice.over ? events.onEnd({ kind: 'opponentLeft', reason: notice.reason }) : events.onLeft(notice))),
      malformed,
    );
    yield* hub.on(
      'MatchAborted',
      MatchAbortedNoticeSchema,
      ours((notice) => events.onEnd({ kind: 'aborted', reason: notice.reason })),
      malformed,
    );
    const lost = Effect.flatMap(hub.closed, (reason) => Effect.sync(() => events.onEnd({ kind: 'connectionLost', reason })));
    yield* Effect.forkScoped(lost);
  });
}
