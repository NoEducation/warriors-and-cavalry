// The wire protocol between the game and the game server: where the hub is, its version, and the shape of every
// message the server sends, as Effect schemas (decoded before the game sees them). Mirrors the records in the
// server's WarriorsAndCavalry.Contracts (camelCase JSON); docs/superpowers/specs/2026-12-05-online-multiplayer-design.md.
import * as Schema from 'effect/Schema';

/** The hub's path on the page's own origin: Vite (development) or the game's container (production) forwards it. */
export const HUB_PATH = '/hubs/game';

/** The protocol version this client speaks; bumped on any incompatible change. */
export const PROTOCOL_VERSION = 1;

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
