// Speaks the match part of the protocol over one hub connection: Hello, the quick match, a match's own calls, and the
// server's match messages, decoded, handed to the game. docs/multiplayer-protocol.md.
import * as Context from 'effect/Context';
import * as Deferred from 'effect/Deferred';
import * as Duration from 'effect/Duration';
import * as Effect from 'effect/Effect';
import * as Exit from 'effect/Exit';
import * as Layer from 'effect/Layer';
import type * as Scope from 'effect/Scope';
import type { WorldCommand } from '../sim/world-command';
import { HubConnection, type HubSession } from './hub-connection';
import { ConnectionLost, type HubCallFailed, ProtocolBroken, type ServerUnreachable } from './hub-errors';
import type { ChecksumReport } from './lockstep-match';
import { matchEvents, type MatchEvents } from './match-events';
import {
  type ClientHello,
  HelloResultSchema,
  HUB_PATH,
  type MatchStart,
  MatchStartSchema,
  NoReplySchema,
  PongResponseSchema,
  PROTOCOL_VERSION,
} from './protocol';

/** One player's connection to the game server, valid until the scope that opened it closes. */
export interface OnlineSession {
  /** The id the server gave this player. */
  readonly playerId: string;
  /** Waits for an opponent: asks for a quick match and succeeds with the `MatchStarting` that follows. */
  readonly quickMatch: Effect.Effect<MatchStart, HubCallFailed | ProtocolBroken | ConnectionLost>;
  /** Hands match `matchId`'s turns and its end (the connection closing included) to `events` while the scope lasts. */
  readonly follow: (matchId: string, events: MatchEvents) => Effect.Effect<void, never, Scope.Scope>;
  /** Tells the server the world is made: ready for turn 0. */
  readonly ready: (matchId: string) => Effect.Effect<void, HubCallFailed>;
  /** Sends a home-player command for the next turn. */
  readonly submit: (matchId: string, command: WorldCommand) => Effect.Effect<void, HubCallFailed>;
  /** Reports a world checksum after a checksum tick. */
  readonly reportChecksum: (matchId: string, report: ChecksumReport) => Effect.Effect<void, HubCallFailed>;
  /** Quits the match; the others are told. */
  readonly leave: (matchId: string) => Effect.Effect<void, HubCallFailed>;
  /** Pings the server once: the round trip in milliseconds. */
  readonly ping: Effect.Effect<number, HubCallFailed>;
}

/** The match link service. */
export interface MatchLinkShape {
  /** Connects to the game hub and says Hello as `displayName`; the connection closes with the scope. */
  readonly open: (displayName: string) => Effect.Effect<OnlineSession, ServerUnreachable | HubCallFailed, Scope.Scope>;
}

/** Waits for the `MatchStarting` that follows `JoinQuickMatch`; a lost connection or a malformed start fails it. */
function quickMatch(hub: HubSession): Effect.Effect<MatchStart, HubCallFailed | ProtocolBroken | ConnectionLost> {
  return Effect.scoped(
    Effect.gen(function* () {
      const started = yield* Deferred.make<MatchStart, ProtocolBroken>();
      yield* hub.on(
        'MatchStarting',
        MatchStartSchema,
        (start) => Deferred.doneUnsafe(started, Exit.succeed(start)),
        (reason) => Deferred.doneUnsafe(started, Exit.fail(new ProtocolBroken({ message: reason }))),
      );
      yield* hub.invoke(NoReplySchema, 'JoinQuickMatch');
      const lost = Effect.flatMap(hub.closed, (reason) => Effect.fail(new ConnectionLost({ message: reason })));
      return yield* Effect.raceFirst(Deferred.await(started), lost);
    }),
  );
}

/** The session over `hub`, an open connection whose player is `playerId`. */
function sessionOf(hub: HubSession, playerId: string): OnlineSession {
  const call = (method: string, request: unknown): Effect.Effect<void, HubCallFailed> =>
    Effect.asVoid(hub.invoke(NoReplySchema, method, request));
  return {
    playerId,
    quickMatch: quickMatch(hub),
    follow: (matchId, events) => matchEvents(hub, matchId, events),
    ready: (matchId) => call('MatchReady', { matchId }),
    submit: (matchId, command) => call('SubmitCommand', { matchId, command }),
    reportChecksum: (matchId, report) => call('ReportChecksum', { matchId, ...report }),
    leave: (matchId) => call('LeaveMatch', { matchId }),
    ping: Effect.map(Effect.timed(hub.invoke(PongResponseSchema, 'Ping', { echo: 'ping' })), ([took]) =>
      Duration.toMillis(took),
    ),
  };
}

const make: Effect.Effect<MatchLinkShape, never, HubConnection> = Effect.gen(function* () {
  const connection = yield* HubConnection;
  return {
    open: (displayName) =>
      Effect.gen(function* () {
        const hub = yield* connection.connect(HUB_PATH);
        const hello: ClientHello = { protocolVersion: PROTOCOL_VERSION, displayName };
        const { playerId } = yield* hub.invoke(HelloResultSchema, 'Hello', hello);
        return sessionOf(hub, playerId);
      }),
  };
});

export class MatchLink extends Context.Service<MatchLink, MatchLinkShape>()('MatchLink') {
  /** The link over the hub connection service. Provide in `src/main.ts`, with `HubConnection.layer`. */
  public static readonly layer: Layer.Layer<MatchLink, never, HubConnection> = Layer.effect(MatchLink, make);
}
