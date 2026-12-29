// The browser's clock as a tick of the game's day, so the start screen has the hour the player has.
import { tickAtHour } from '../sim/daylight';

/** A tick at which the game's clock shows the local time of `now`. */
export function clockTick(now: Date): number {
  return tickAtHour(now.getHours() + now.getMinutes() / 60);
}
