// The level chosen for a game, kept in the page URL like the game type. No DOM in the pure part (unit-tested in Node).
import { type Level, LEVELS } from '../sim/level';

/** The URL query parameter that holds the level. */
const LEVEL_PARAM = 'level';

/** The `level` query parameter when it equals a level exactly, otherwise `'medium'`. */
export function parseLevel(search: string): Level {
  const raw = new URLSearchParams(search).get(LEVEL_PARAM);
  return LEVELS.find((level) => level === raw) ?? 'medium';
}

/** Puts `level` in the page URL's query string without reloading, so a reload or shared link plays the same level. */
export function writeLevelToUrl(level: Level): void {
  const url = new URL(location.href);
  url.searchParams.set(LEVEL_PARAM, level);
  history.replaceState(null, '', url);
}
