import { describe, expect, it } from 'vitest';
import { lobbyNameOrDefault, lobbyRefusalText as refusalOf } from '../src/game/lobby-text';
import { EN, PL } from '../src/i18n/messages';

/** The English sentence for a lobby call that failed with `message`. */
function lobbyRefusalText(message: string): string {
  return refusalOf(message)(EN);
}

describe('lobbyRefusalText', () => {
  it('finds the refusal code in a hub error', () => {
    expect(lobbyRefusalText("An unexpected error occurred invoking 'JoinLobby' on the server. HubException: LobbyFull")).toBe(
      'That lobby is full.',
    );
    expect(lobbyRefusalText('HubException: BuildMismatch')).toContain('different version');
    expect(lobbyRefusalText('NotEnoughPlayers')).toBe('Wait for someone to join, or add a computer.');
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

describe('lobby refusals in Polish', () => {
  it('says each refusal, and falls back in Polish for a code it does not know', () => {
    expect(refusalOf('HubException: LobbyFull')(PL)).toBe('To lobby jest pełne.');
    expect(refusalOf('HubException: SomethingNew')(EN)).toBe('The server could not do that just now.');
    expect(refusalOf('HubException: SomethingNew')(PL)).toBe(PL.lobby.unknownRefusal);
    expect(PL.lobby.unknownRefusal).not.toBe(EN.lobby.unknownRefusal);
  });
});

describe('lobbyNameOrDefault', () => {
  it("keeps a typed name and names a blank one after its host, in the player's language", () => {
    expect(lobbyNameOrDefault('Wojna', 'Ala', PL)).toBe('Wojna');
    expect(lobbyNameOrDefault('   ', 'Ann', EN)).toBe("Ann's game");
    expect(lobbyNameOrDefault('', 'Ala', PL)).toBe('Gra gracza Ala');
  });
});
