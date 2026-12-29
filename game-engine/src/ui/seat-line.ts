// One line of a lobby, as its rows and its map show it: who is there and what the person looking may do with it.
import type { TextPick } from '../i18n/messages';
import type { MatchSeat } from '../sim/match-seat';

export interface SeatLine {
  /** The player of the line; null while it is empty. */
  readonly seat: MatchSeat | null;
  /** What the player is called; on an empty line, what its button says. */
  readonly name: TextPick;
  /** The sign on the player's castle site: a letter, a number or a star. */
  readonly mark: string;
  /** True for the person looking: a lord stands beside their name. */
  readonly isYou: boolean;
  /** True when the person looking may choose this player's site, team and level. */
  readonly canEdit: boolean;
  /** True when the person looking may take this player away. */
  readonly canRemove: boolean;
  /** True when the person looking may swap castle sites with this player at one press. */
  readonly canSwap: boolean;
  /** True when pressing the empty line adds a computer. */
  readonly canAdd: boolean;
}

/** The mark of the person looking. */
export const YOUR_MARK = '★';

/** The name of the computer in `row`. */
export function computerName(row: number): TextPick {
  return (m) => m.menu.lobby.computer(row);
}
