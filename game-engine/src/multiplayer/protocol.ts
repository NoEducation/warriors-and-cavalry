// The wire protocol between the game and the game server: where the hub is, its version, and the shape of every
// message the server sends, as Effect schemas (decoded before the game sees them). Mirrors the records in the
// server's WarriorsAndCavalry.Contracts (camelCase JSON); the source of truth is docs/multiplayer-protocol.md.
import * as Schema from 'effect/Schema';
import { LEVELS } from '../sim/level';
import type { WorldCommand } from '../sim/world-command';

/** The hub's path on the page's own origin: Vite (development) or the game's container (production) forwards it. */
export const HUB_PATH = '/hubs/game';

/** The protocol version this client speaks; bumped on any incompatible change. */
export const PROTOCOL_VERSION = 4;

/** The `Ping` request: the server answers with the same `echo` text. */
export interface PingRequest {
  readonly echo: string;
}

/** The server's answer to `Ping`: the request's echo text and the server's UTC time (ISO 8601 text). */
export const PongResponseSchema = Schema.Struct({
  echo: Schema.String,
  serverTimeUtc: Schema.String,
});

/** A decoded `Ping` answer. */
export type PongResponse = typeof PongResponseSchema.Type;

/** The `Hello` request, the first call after connecting. */
export interface ClientHello {
  readonly protocolVersion: number;
  /** This client's build (`BUILD_ID`); a lobby admits only its host's build. */
  readonly buildId: string;
  readonly displayName: string;
}

/** The server's answer to `Hello`: the id this connection plays under. */
export const HelloResultSchema = Schema.Struct({ playerId: Schema.String });

/** A hub method that answers nothing: its hub result has no `value`. */
export const NoReplySchema = Schema.Unknown;

/**
 * What every hub method answers (docs/multiplayer-protocol.md, *Refusals*): `ok` with the method's `value` (left out
 * when it has none), or not `ok` with the refusal's `error` code.
 */
export const HubResultSchema = Schema.Struct({
  ok: Schema.Boolean,
  value: Schema.optional(Schema.Unknown),
  error: Schema.optional(Schema.String),
});

/** A decoded hub result. */
export type HubResult = typeof HubResultSchema.Type;

/** An unsigned 32-bit whole number: seeds and checksums. */
export const Uint32 = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 0xffffffff }));

/** A whole number that counts: slots, turn numbers, ticks, lockstep settings. */
export const Count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

/** A team, from 1; players of one team are allies. */
export const Team = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));

/** How well a computer plays. */
export const ComputerLevel = Schema.Literals(LEVELS);

/** `MatchStarting`: the world to make, the people and the computers, this client's slot and the lockstep numbers. */
export const MatchStartSchema = Schema.Struct({
  matchId: Schema.String,
  seed: Uint32,
  players: Schema.Array(Schema.Struct({ slot: Count, displayName: Schema.String, team: Team })),
  computers: Schema.Array(Schema.Struct({ slot: Count, level: ComputerLevel, team: Team })),
  yourSlot: Count,
  ticksPerTurn: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  inputDelayTurns: Count,
  checksumEveryTurns: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
});
export type MatchStart = typeof MatchStartSchema.Type;

/**
 * `TurnClosed`: one turn's commands, each stamped with its sender's slot. The commands are opaque here: each is checked
 * on its own (`wellFormedTurn`), so one malformed command is skipped by every client instead of ending the match.
 */
export const TurnClosedSchema = Schema.Struct({
  matchId: Schema.String,
  number: Count,
  commands: Schema.Array(Schema.Struct({ slot: Count, command: Schema.Unknown })),
});
export type TurnClosed = typeof TurnClosedSchema.Type;

/** `Desynced`: the players' checksums for `tick` differ. */
export const DesyncNoticeSchema = Schema.Struct({
  matchId: Schema.String,
  tick: Count,
  checksums: Schema.Array(Schema.Struct({ slot: Count, checksum: Uint32 })),
});
export type DesyncNotice = typeof DesyncNoticeSchema.Type;

/** `PlayerLeft`: the player in `slot` left or lost their connection; `over` when the match is over with them, else the others play on. */
export const PlayerLeftNoticeSchema = Schema.Struct({
  matchId: Schema.String,
  slot: Count,
  reason: Schema.Literals(['left', 'disconnected']),
  over: Schema.Boolean,
});
export type PlayerLeftNotice = typeof PlayerLeftNoticeSchema.Type;

/** `MatchAborted`: the server ended the match, `reason` a short code such as `ReadyTimeout`. */
export const MatchAbortedNoticeSchema = Schema.Struct({ matchId: Schema.String, reason: Schema.String });
export type MatchAbortedNotice = typeof MatchAbortedNoticeSchema.Type;

/** A command sent for the next turn of a match. */
export interface SubmitCommandRequest {
  readonly matchId: string;
  readonly command: WorldCommand;
}

/** A world checksum after a checksum tick. */
export interface ChecksumReportRequest {
  readonly matchId: string;
  readonly tick: number;
  readonly checksum: number;
}

/** `MatchReady` and `LeaveMatch`: just the match. */
export interface MatchRequest {
  readonly matchId: string;
}
