// The online lobby screens and the server's lobby refusals, in English.

/** A code the server refuses a lobby call with (docs/multiplayer-protocol.md, *Refusals*). */
export type RefusalCode =
  | 'LobbyFull'
  | 'LobbyGone'
  | 'BuildMismatch'
  | 'NotHost'
  | 'NotEnoughPlayers'
  | 'OneTeamOnly'
  | 'MapTooSmall'
  | 'NotYourSeat'
  | 'SiteTaken'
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
  waitingForSecond: 'Wait for someone to join, or add a computer.',
  waitingForHost: 'Waiting for the host to start.',
  openSlot: 'Waiting for a player…',
  /** On a line of the list when the map has a castle site for everyone already there and no more. */
  noSiteLeft: 'No castle site left on this map',
  /** What a press on the map does now, for the selected player: only sites nobody holds can be chosen. */
  tip: (name: string, you: boolean): string =>
    you ? 'Click a free castle site on the map to start there.' : `Click a free castle site on the map to put ${name} there.`,
  noFreeSite: 'Every castle site is taken, so nobody can move.',
  mapNotDrawn: 'The map could not be drawn. The host can try another seed.',
  hostMark: 'host',
  youMark: 'you',
  closed: 'The host closed the lobby.',
  refusals: {
    LobbyFull: 'That lobby is full.',
    LobbyGone: 'That lobby is no longer open.',
    BuildMismatch: 'That lobby’s host plays a different version of the game.',
    NotHost: 'Only the host can do that.',
    NotEnoughPlayers: 'Wait for someone to join, or add a computer.',
    OneTeamOnly: 'Everyone is on the same team. Move someone to another team.',
    MapTooSmall: 'That map has too few castle sites. Try another seed.',
    NotYourSeat: 'That is another player’s choice.',
    SiteTaken: 'That castle site is taken. Choose a free one.',
    AlreadyInLobby: 'You are already in a lobby.',
    AlreadyInMatch: 'You are already playing a match.',
    ServerError: 'The server failed; reconnect to keep playing.',
    ServerDraining: 'The server is about to update. Try again in a few minutes.',
    ServerFull: 'The server is full right now. Try again later.',
  } as Record<RefusalCode, string>,
  unknownRefusal: 'The server could not do that just now.',
};
