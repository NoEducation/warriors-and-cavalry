// Leaving a match reloads the start screen and releases the current game's resources.

/** Leave local play without reopening the setup panel for the last game. */
export function backToStart(): void {
  const url = new URL(location.href);
  url.searchParams.delete('mode');
  location.assign(url);
}

/** Reloads the page into the start menu with Online chosen. */
export function backToMenu(): void {
  const url = new URL(location.href);
  url.search = '?mode=online';
  location.assign(url);
}
