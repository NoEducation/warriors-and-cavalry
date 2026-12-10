// The online lobby screens and the server's lobby refusals, in English.

/** A code the server refuses a lobby call with (docs/multiplayer-protocol.md, *Refusals*). */
export type RefusalCode =
  | 'LobbyFull'
  | 'LobbyGone'
  | 'BuildMismatch'
  | 'NotHost'
  | 'NotEnoughPlayers'
  | 'AlreadyInLobby'
  | 'AlreadyInMatch'
  | 'ServerError'
  | 'ServerDraining'
  | 'ServerFull';

export const lobby = {
  title: 'Online',
  yourName: 'Your name',
  openLobbies: 'Open lobbies',
  refresh: 'Refresh',
  lobby: 'Lobby',
  lobbyPlaceholder: 'your name’s game',
  /** The name of a lobby created with none typed. */
  defaultName: (host: string): string => `${host}'s game`,
  /** The name of a player who never typed one. */
  defaultPlayer: 'Player',
  seed: 'Seed',
  createLobby: 'Create lobby',
  back: 'Back',
  loading: 'Loading lobbies…',
  none: 'No open lobbies. Create one!',
  host: (name: string): string => `Host: ${name}`,
  join: 'Join',
  differentVersion: 'Different version',
  versionTip: (host: string, mine: string): string => `The host plays build ${host}; this game is ${mine}.`,
  leave: 'Leave',
  startMatch: 'Start match',
  mapSeed: (seed: number): string => `Map seed ${seed}`,
  waitingForSecond: 'Waiting for a second player…',
  waitingForHost: 'Waiting for the host to start…',
  slot: 'Slot',
  openSlot: 'Open slot',
  hostMark: 'host',
  youMark: 'you',
  closed: 'The host closed the lobby.',
  refusals: {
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
  } as Record<RefusalCode, string>,
  unknownRefusal: 'The server could not do that just now.',
};
