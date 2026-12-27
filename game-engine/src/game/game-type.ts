// The game types in the start menu, including solo castle practice.
// No DOM in the pure parts (unit-tested in Node).
import type { Level } from '../sim/level';
import { fitSeats, type MatchSeat } from '../sim/match-seat';
import type { MenuEntry } from '../ui/entry-list';

/** Every game type, in menu order. */
export const GAME_TYPES = Object.freeze(['raiders', 'computer', 'peaceful', 'online'] as const);
export type GameType = (typeof GAME_TYPES)[number];

/** A slot the computer plays, and how well. */
export interface ComputerSeat {
  readonly slot: number;
  readonly level: Level;
}

/** Who takes part in a match of one game type: the player slots and whether raider waves come. */
export interface MatchPlayers {
  readonly players: readonly number[];
  /** The team of each of `players`, in their order; left out when nobody has a rival. */
  readonly teams?: readonly number[];
  /** The computers among `players`. */
  readonly computers: readonly ComputerSeat[];
  readonly raids: boolean;
  /** How strong the raider waves are: the chosen level for a raiders game, Medium otherwise. */
  readonly raidStrength: Level;
}

/** The start menu's entries in display order. */
const ENTRIES: MenuEntry<GameType>[] = [
  { value: 'computer', label: (m) => m.menu.entries.computer, icon: 'knight', primary: true,
    setup: { levelLabel: (m) => m.menu.setup.computerLevel, hints: (m) => m.menu.setup.computerHints, lobby: true } },
  { value: 'raiders', label: (m) => m.menu.entries.raiders, icon: 'swords', primary: false,
    setup: { levelLabel: (m) => m.menu.setup.raiderLevel, hints: (m) => m.menu.setup.raiderHints } },
  { value: 'peaceful', label: (m) => m.menu.entries.peaceful, icon: 'keep', primary: false,
    setup: { levelLabel: (m) => m.menu.setup.openingTime, hints: (m) => m.menu.setup.peacefulHints } },
  { value: 'online', label: (m) => m.menu.entries.online, icon: 'globe', primary: false, setup: null },
];
export const GAME_TYPE_ENTRIES: readonly MenuEntry<GameType>[] = Object.freeze(ENTRIES.map((entry) => Object.freeze(entry)));

/** Limit static releases to the modes that run without the multiplayer server. */
export function menuEntries(online: boolean): readonly MenuEntry<GameType>[] {
  return online ? GAME_TYPE_ENTRIES : GAME_TYPE_ENTRIES.filter((entry) => entry.value !== 'online');
}

/** The URL query parameter that holds the game type. */
const MODE_PARAM = 'mode';

/** The game types that open a setup screen (level and map seed) before they start. */
export const GAME_TYPES_WITH_SETUP: readonly GameType[] = Object.freeze(
  GAME_TYPE_ENTRIES.filter((entry) => entry.setup !== null).map((entry) => entry.value),
);

/** The `mode` query parameter when it is exactly a type with a setup screen, otherwise null. */
export function setupTypeIn(search: string): GameType | null {
  const raw = new URLSearchParams(search).get(MODE_PARAM);
  return GAME_TYPES_WITH_SETUP.find((type) => type === raw) ?? null;
}

/** The `mode` query parameter when it names a game type exactly, otherwise `'computer'`: the entry focused first. */
export function parseGameType(search: string): GameType {
  const raw = new URLSearchParams(search).get(MODE_PARAM);
  return GAME_TYPES.find((type) => type === raw) ?? 'computer';
}

/** The seats of a game nobody chose any for: a person on site 0 against the computer at `level`, or against a person online. */
export function usualSeats(type: GameType, level: Level): readonly MatchSeat[] {
  return [
    { slot: 0, team: 1, computer: null },
    { slot: 1, team: 2, computer: type === 'online' ? null : level },
  ];
}

/**
 * The players on a map with `siteCount` castle sites: `seats` (see `fitSeats`) in a game against the computer or online. Peaceful games always play
 * solo. A competitive game falls back to raiders when the map has room for only one castle.
 */
export function matchPlayers(type: GameType, siteCount: number, level: Level = 'medium', seats: readonly MatchSeat[] = usualSeats(type, level)): MatchPlayers {
  if (type === 'peaceful') return { players: [0], computers: [], raids: false, raidStrength: 'medium' };
  if (type === 'raiders' || siteCount < 2) {
    return { players: [0], computers: [], raids: true, raidStrength: type === 'raiders' ? level : 'medium' };
  }
  const fitted = fitSeats(seats, siteCount);
  return {
    players: fitted.map((seat) => seat.slot),
    teams: fitted.map((seat) => seat.team),
    computers: fitted.flatMap(({ slot, computer }) => (computer === null ? [] : [{ slot, level: computer }])),
    raids: false,
    raidStrength: 'medium',
  };
}

/** Puts `type` in the page URL's query string without reloading, so a reload or shared link plays the same game. */
export function writeGameTypeToUrl(type: GameType): void {
  const url = new URL(location.href);
  url.searchParams.set(MODE_PARAM, type);
  history.replaceState(null, '', url);
}
