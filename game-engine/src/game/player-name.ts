// The name a player goes by online, remembered in the browser between visits. Only a convenience: the server knows a
// player by their connection, not by their name.

/** Where the name is kept: `localStorage`, or a stand-in in tests. */
export type NameStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The `localStorage` key of the name. */
const KEY = 'warriors-and-cavalry.player-name';
/** The longest name kept, as the server keeps it. */
export const MAX_PLAYER_NAME = 32;
/** `text` trimmed and cut to `MAX_PLAYER_NAME`; blank gives `fallback` (the default name in the player's language). */
export function cleanPlayerName(text: string, fallback: string): string {
  const name = text.trim().slice(0, MAX_PLAYER_NAME);
  return name === '' ? fallback : name;
}

/** The remembered name, or `fallback` (the default name in the player's language; also when storage is refused). */
export function loadPlayerName(fallback: string, storage: NameStorage | null = browserStorage()): string {
  try {
    return cleanPlayerName(storage?.getItem(KEY) ?? '', fallback);
  } catch {
    return fallback;
  }
}

/** Remembers `name` (blank gives `fallback`) for the next visit; nothing when the browser refuses storage. */
export function savePlayerName(name: string, fallback: string, storage: NameStorage | null = browserStorage()): void {
  try {
    storage?.setItem(KEY, cleanPlayerName(name, fallback));
  } catch {
    // Storage full or blocked: the name is simply not remembered.
  }
}

function browserStorage(): NameStorage | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}
