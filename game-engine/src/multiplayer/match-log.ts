// The log of one online match as one player saw it: enough to rebuild the world and replay every turn offline, to
// find where a desync started. Written by `MatchRecorder`, read by the replay (src/game/match-replay.ts).
import * as Schema from 'effect/Schema';
import { LEVELS } from '../sim/level';
import { PlayerCommandSchema } from '../sim/command-schema';

const Whole = Schema.Int;

/** A match log, as JSON: version 2 (teams and computers). Only turns with commands are kept; `turnCount` says how many were received. */
export const MatchLogSchema = Schema.Struct({
  matchLogVersion: Schema.Literal(2),
  buildId: Schema.String,
  seed: Whole,
  mapSize: Whole,
  slot: Whole,
  settings: Schema.Struct({ ticksPerTurn: Whole, inputDelayTurns: Whole, checksumEveryTurns: Whole }),
  players: Schema.Array(Schema.Struct({ slot: Whole, displayName: Schema.String, team: Whole })),
  computers: Schema.Array(Schema.Struct({ slot: Whole, level: Schema.Literals(LEVELS), team: Whole })),
  turnCount: Whole,
  turns: Schema.Array(Schema.Struct({ number: Whole, commands: Schema.Array(PlayerCommandSchema) })),
  checksums: Schema.Array(Schema.Struct({ tick: Whole, checksum: Whole })),
  end: Schema.NullOr(Schema.String),
});
export type MatchLog = typeof MatchLogSchema.Type;

/** What a log knows from the start of the match. */
export type MatchLogHeader = Omit<MatchLog, 'matchLogVersion' | 'turnCount' | 'turns' | 'checksums' | 'end'>;
