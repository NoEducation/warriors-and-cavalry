// What the player is told when the server refuses a lobby call. Pure.

/** The sentence for each lobby refusal code (docs/multiplayer-protocol.md, *Refusals*). */
const REFUSALS: Readonly<Record<string, string>> = Object.freeze({
  LobbyFull: 'That lobby is full.',
  LobbyGone: 'That lobby is no longer open.',
  BuildMismatch: 'That lobby’s host plays a different version of the game.',
  NotHost: 'Only the host can start the match.',
  NotEnoughPlayers: 'Wait for a second player to join.',
  AlreadyInLobby: 'You are already in a lobby.',
  AlreadyInMatch: 'You are already playing a match.',
  ServerError: 'The server failed; reconnect to keep playing.',
  ServerDraining: 'The server is about to update. Try again in a few minutes.',
  ServerFull: 'The server is full right now. Try again later.',
});

/** The sentence for a lobby call that failed with `message` (a hub error carries the refusal code in its text). */
export function lobbyRefusalText(message: string): string {
  const code = Object.keys(REFUSALS).find((each) => new RegExp(`\\b${each}\\b`).test(message));
  return code ? REFUSALS[code] : 'The server could not do that just now.';
}

/** The line shown in the lobby list when the lobby the player was in closed. */
export const LOBBY_CLOSED_TEXT = 'The host closed the lobby.';
