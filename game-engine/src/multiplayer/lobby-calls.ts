// The lobby part of a session with the game server: list, create, join, leave and start lobbies, and hear the lobby
// messages (decoded) until the match starts. docs/multiplayer-protocol.md.
import * as Effect from 'effect/Effect';
import type * as Scope from 'effect/Scope';
import type { Level } from '../sim/level';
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
  type MoveSeatRequest,
  type SetComputerRequest,
  type SetLobbyMapRequest,
  type SetTeamRequest,
} from './lobby-protocol';
import { type MatchStart, MatchStartSchema, NoReplySchema } from './protocol';

/** Who hears the lobby messages while a player looks for or waits in a lobby. */
export interface LobbyEvents {
  /** The open lobbies changed (heard after `list`, until creating or joining). */
  readonly onList: (lobbies: readonly LobbySummary[]) => void;
  /** Something in the player's lobby changed: who is in it, a seat, a computer or the map. */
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

  /** Opens a lobby with this player as host. */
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

  /** Moves the player of `row` to castle site `slot`: this player's own row, or for the host a computer's. */
  public moveSeat(row: number, slot: number): Effect.Effect<void, HubCallFailed> {
    const request: MoveSeatRequest = { row, slot };
    return Effect.asVoid(this.hub.invoke(NoReplySchema, 'MoveSeat', request));
  }

  /** Puts the player of `row` in `team`: this player's own row, or for the host a computer's. */
  public setTeam(row: number, team: number): Effect.Effect<void, HubCallFailed> {
    const request: SetTeamRequest = { row, team };
    return Effect.asVoid(this.hub.invoke(NoReplySchema, 'SetTeam', request));
  }

  /** Gives `row` a computer of `level`, or takes the computer there away with null (host only). */
  public setComputer(row: number, level: Level | null): Effect.Effect<void, HubCallFailed> {
    const request: SetComputerRequest = { row, level };
    return Effect.asVoid(this.hub.invoke(NoReplySchema, 'SetComputer', request));
  }

  /** Plays on map `seed`, which has `capacity` castle sites (host only). */
  public setMap(seed: number, capacity: number): Effect.Effect<void, HubCallFailed> {
    const request: SetLobbyMapRequest = { seed, capacity };
    return Effect.asVoid(this.hub.invoke(NoReplySchema, 'SetLobbyMap', request));
  }

  /** Starts the match of this player's lobby (host only); `onStart` follows for every member. */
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
