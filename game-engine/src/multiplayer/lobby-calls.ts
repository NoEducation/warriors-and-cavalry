// The lobby part of a session with the game server: list, create, join, leave and start lobbies, and hear the lobby
// messages (decoded) until the match starts. docs/multiplayer-protocol.md.
import * as Effect from 'effect/Effect';
import type * as Scope from 'effect/Scope';
import type { HubSession } from './hub-connection';
import type { HubCallFailed } from './hub-errors';
import {
  type CreateLobbyRequest,
  type JoinLobbyRequest,
  type LobbyClosedNotice,
  LobbyClosedNoticeSchema,
  LobbyListSchema,
  type LobbySummary,
  type LobbyView,
  LobbyViewSchema,
} from './lobby-protocol';
import { type MatchStart, MatchStartSchema, NoReplySchema } from './protocol';

/** Who hears the lobby messages while a player looks for or waits in a lobby. */
export interface LobbyEvents {
  /** The open lobbies changed (heard after `list`, until creating or joining). */
  readonly onList: (lobbies: readonly LobbySummary[]) => void;
  /** Someone joined or left the player's lobby. */
  readonly onUpdate: (lobby: LobbyView) => void;
  /** The player's lobby closed: its host left. */
  readonly onClosed: (notice: LobbyClosedNotice) => void;
  /** The host started: the match is made. */
  readonly onStart: (start: MatchStart) => void;
  /** A message did not have the protocol's shape. */
  readonly onMalformed: (reason: string) => void;
  /** The connection closed. */
  readonly onLost: (reason: string) => void;
}

export class LobbyCalls {
  /** The lobby calls over `hub`, an open connection that said Hello. */
  public constructor(private readonly hub: HubSession) {}

  /** The open lobbies, oldest first; from now on `onList` hears each change, until creating or joining. */
  public list(): Effect.Effect<readonly LobbySummary[], HubCallFailed> {
    return this.hub.invoke(LobbyListSchema, 'ListLobbies');
  }

  /** Opens a lobby with this player as host (slot 0). */
  public create(name: string, seed: number): Effect.Effect<LobbyView, HubCallFailed> {
    const request: CreateLobbyRequest = { name, seed };
    return this.hub.invoke(LobbyViewSchema, 'CreateLobby', request);
  }

  /** Joins lobby `lobbyId`; refused (in the error's message) when it is full, gone or of another build. */
  public join(lobbyId: string): Effect.Effect<LobbyView, HubCallFailed> {
    const request: JoinLobbyRequest = { lobbyId };
    return this.hub.invoke(LobbyViewSchema, 'JoinLobby', request);
  }

  /** Leaves this player's lobby; a host leaving closes it. */
  public leave(): Effect.Effect<void, HubCallFailed> {
    return Effect.asVoid(this.hub.invoke(NoReplySchema, 'LeaveLobby'));
  }

  /** Starts the match of this player's full lobby (host only); `onStart` follows for every member. */
  public start(): Effect.Effect<void, HubCallFailed> {
    return Effect.asVoid(this.hub.invoke(NoReplySchema, 'StartMatch'));
  }

  /** Hands every lobby message, and the connection closing, to `events` for as long as the scope lasts. */
  public watch(events: LobbyEvents): Effect.Effect<void, never, Scope.Scope> {
    const hub = this.hub;
    return Effect.gen(function* () {
      yield* hub.on('LobbiesChanged', LobbyListSchema, events.onList, events.onMalformed);
      yield* hub.on('LobbyUpdated', LobbyViewSchema, events.onUpdate, events.onMalformed);
      yield* hub.on('LobbyClosed', LobbyClosedNoticeSchema, events.onClosed, events.onMalformed);
      yield* hub.on('MatchStarting', MatchStartSchema, events.onStart, events.onMalformed);
      yield* Effect.forkScoped(Effect.flatMap(hub.closed, (reason) => Effect.sync(() => events.onLost(reason))));
    });
  }
}
