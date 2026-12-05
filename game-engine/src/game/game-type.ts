// The kind of game chosen in the start menu: against the raider waves, a computer player, or another player online.
// No DOM in the pure parts (unit-tested in Node).
import type { GameTypeChoice } from '../ui/start-menu';

/** Every game type, in menu order. */
export const GAME_TYPES = Object.freeze(['raiders', 'computer', 'online'] as const);
export type GameType = (typeof GAME_TYPES)[number];

/** Who takes part in a match of one game type: the player slots and whether raider waves come. */
export interface MatchPlayers {
  readonly players: readonly number[];
  readonly raids: boolean;
}

/** What the start menu offers for each game type, in menu order. */
export const GAME_TYPE_CHOICES: readonly GameTypeChoice<GameType>[] = Object.freeze([
  Object.freeze({ value: 'raiders', label: 'Raiders', description: 'Hold off the raider waves' }),
  Object.freeze({ value: 'computer', label: 'Computer', description: "Raise your castle against a rival lord's" }),
  Object.freeze({ value: 'online', label: 'Online', description: 'Play another player through the server; it picks the map' }),
] as const);

/** The URL query parameter that holds the game type. */
const MODE_PARAM = 'mode';

/** The `mode` query parameter when it names a game type exactly, otherwise `'raiders'`. */
export function parseGameType(search: string): GameType {
  const raw = new URLSearchParams(search).get(MODE_PARAM);
  return GAME_TYPES.find((type) => type === raw) ?? 'raiders';
}

/**
 * The players of a `type` game on a map with `homeAreaCount` home areas: slot 0 alone with raids, or slots 0 and 1
 * without raids (the computer, or the other online player, in slot 1). A map with room for one castle only gives the
 * raiders game.
 */
export function matchPlayers(type: GameType, homeAreaCount: number): MatchPlayers {
  if (type !== 'raiders' && homeAreaCount >= 2) return { players: [0, 1], raids: false };
  return { players: [0], raids: true };
}

/** Puts `type` in the page URL's query string without reloading, so a reload or shared link plays the same game. */
export function writeGameTypeToUrl(type: GameType): void {
  const url = new URL(location.href);
  url.searchParams.set(MODE_PARAM, type);
  history.replaceState(null, '', url);
}
