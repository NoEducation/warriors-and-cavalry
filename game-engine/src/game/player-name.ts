// The name a player goes by online, remembered in the browser between visits. Only a convenience: the server knows a
// player by their connection, not by their name.

/** Where the name is kept: `localStorage`, or a stand-in in tests. */
export type NameStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The `localStorage` key of the name. */
const KEY = 'warriors-and-cavalry.player-name';
/** The longest name kept, as the server keeps it. */
export const MAX_PLAYER_NAME = 32;
/** The name of a player who never typed one. */
export const DEFAULT_PLAYER_NAME = 'Player';

/** `text` trimmed and cut to `MAX_PLAYER_NAME`; blank gives `DEFAULT_PLAYER_NAME`. */
export function cleanPlayerName(text: string): string {
  const name = text.trim().slice(0, MAX_PLAYER_NAME);
  return name === '' ? DEFAULT_PLAYER_NAME : name;
}

/** The remembered name, or `DEFAULT_PLAYER_NAME` (also when the browser refuses storage). */
export function loadPlayerName(storage: NameStorage | null = browserStorage()): string {
  try {
    return cleanPlayerName(storage?.getItem(KEY) ?? '');
  } catch {
    return DEFAULT_PLAYER_NAME;
  }
}

/** Remembers `name` for the next visit; nothing when the browser refuses storage. */
export function savePlayerName(name: string, storage: NameStorage | null = browserStorage()): void {
  try {
    storage?.setItem(KEY, cleanPlayerName(name));
  } catch {
    // Storage full or blocked: the name is simply not remembered.
  }
}

function browserStorage(): NameStorage | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}
