// The opening stage's clock. No DOM; the stage's words are in `src/i18n/` (`hud.opening`).
import { TICKS_PER_SECOND } from '../sim/game-time';

/** `2:41`: the opening time left, seconds rounded up. */
export function openingClockText(ticksLeft: number): string {
  const seconds = Math.ceil(ticksLeft / TICKS_PER_SECOND);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
