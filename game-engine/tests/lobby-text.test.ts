import { describe, expect, it } from 'vitest';
import { lobbyRefusalText } from '../src/game/lobby-text';

describe('lobbyRefusalText', () => {
  it('finds the refusal code in a hub error', () => {
    expect(lobbyRefusalText("An unexpected error occurred invoking 'JoinLobby' on the server. HubException: LobbyFull")).toBe(
      'That lobby is full.',
    );
    expect(lobbyRefusalText('HubException: BuildMismatch')).toContain('different version');
    expect(lobbyRefusalText('NotEnoughPlayers')).toBe('Wait for a second player to join.');
  });

  it('tells the player to reconnect after a server failure', () => {
    expect(lobbyRefusalText('ServerError')).toBe('The server failed; reconnect to keep playing.');
  });

  it('explains a server that drains before an update or is full', () => {
    expect(lobbyRefusalText('HubException: ServerDraining')).toBe('The server is about to update. Try again in a few minutes.');
    expect(lobbyRefusalText('ServerFull')).toBe('The server is full right now. Try again later.');
  });

  it('has a plain sentence for anything else', () => {
    expect(lobbyRefusalText('Invocation canceled')).toBe('The server could not do that just now.');
  });
});
