// Leaving online play: back to the start menu with Online chosen, as a fresh page, which also closes the connection.

/** Reloads the page into the start menu with Online chosen. */
export function backToMenu(): void {
  const url = new URL(location.href);
  url.search = '?mode=online';
  location.assign(url);
}
