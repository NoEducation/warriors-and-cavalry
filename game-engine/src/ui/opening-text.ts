// Player-facing text of the opening stage. No DOM.
import { TICKS_PER_SECOND } from '../sim/game-time';

/** The opening panel's heading. */
export const OPENING_TITLE = 'Raise your castle';

/** The banner shown when the opening's time ran out. */
export const OPENING_DEFEAT_TEXT = 'Your castle was not raised in time';

/** `2:41`: the opening time left, seconds rounded up. */
export function openingClockText(ticksLeft: number): string {
  const seconds = Math.ceil(ticksLeft / TICKS_PER_SECOND);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
