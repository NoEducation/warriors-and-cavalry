// The lobby part of the wire protocol: the shape of every lobby message the server sends, as Effect schemas, and the
// lobby requests. Mirrors the records in WarriorsAndCavalry.Contracts/Lobby; docs/multiplayer-protocol.md.
import * as Schema from 'effect/Schema';
import { Count, Uint32 } from './protocol';

/** One open lobby as the lobby list shows it. */
export const LobbySummarySchema = Schema.Struct({
  lobbyId: Schema.String,
  name: Schema.String,
  hostName: Schema.String,
  hostBuildId: Schema.String,
  players: Count,
  capacity: Count,
});
export type LobbySummary = typeof LobbySummarySchema.Type;

/** `ListLobbies`' answer and `LobbiesChanged`: the open lobbies, oldest first. */
export const LobbyListSchema = Schema.Array(LobbySummarySchema);

/** A lobby as its members see it: `CreateLobby`'s and `JoinLobby`'s answer, and `LobbyUpdated`. */
export const LobbyViewSchema = Schema.Struct({
  lobbyId: Schema.String,
  name: Schema.String,
  seed: Uint32,
  hostPlayerId: Schema.String,
  hostBuildId: Schema.String,
  capacity: Count,
  members: Schema.Array(Schema.Struct({ playerId: Schema.String, displayName: Schema.String, slot: Count })),
});
export type LobbyView = typeof LobbyViewSchema.Type;

/** `LobbyClosed`: the lobby closed without starting, because its host left. */
export const LobbyClosedNoticeSchema = Schema.Struct({ lobbyId: Schema.String, reason: Schema.Literals(['hostLeft']) });
export type LobbyClosedNotice = typeof LobbyClosedNoticeSchema.Type;

/** `CreateLobby`: a lobby named `name` (blank: "<host>'s game") on map `seed`. */
export interface CreateLobbyRequest {
  readonly name: string;
  readonly seed: number;
}

/** `JoinLobby`: the lobby to join, from the list. */
export interface JoinLobbyRequest {
  readonly lobbyId: string;
}
