// A received turn's commands checked one by one: the well-formed ones are kept in order, the rest dropped. Every
// client decodes the same bytes with the same schema, so every client drops the same commands and stays in sync.
import { isPlayerCommand } from '../sim/command-schema';
import type { PlayerCommand } from '../sim/world-command';
import type { TurnClosed } from './protocol';
import type { Turn } from './turn-buffer';

/** A turn with only its well-formed commands, and how many were dropped. */
export interface CheckedTurn {
  readonly turn: Turn;
  readonly dropped: number;
}

/** `turn` as the game applies it: its well-formed commands, in order; call on every `TurnClosed` before the buffer. */
export function wellFormedTurn(turn: TurnClosed): CheckedTurn {
  const commands: PlayerCommand[] = turn.commands.filter((entry): entry is PlayerCommand => isPlayerCommand(entry));
  return { turn: { number: turn.number, commands }, dropped: turn.commands.length - commands.length };
}
