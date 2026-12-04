import { describe, expect, it } from 'vitest';
import { GAME_TYPES, matchPlayers, parseGameType } from '../src/game/game-type';

describe('parseGameType', () => {
  it('reads the game type from the mode parameter', () => {
    expect(parseGameType('?seed=5&mode=computer')).toBe('computer');
    expect(parseGameType('?mode=raiders')).toBe('raiders');
  });

  it.each(['', '?seed=5', '?mode=', '?mode=Computer', '?mode=pirates', '?mode= computer'])(
    'falls back to raiders for %j',
    (search) => {
      expect(parseGameType(search)).toBe('raiders');
    },
  );
});

describe('matchPlayers', () => {
  it('lists raiders first, then the computer', () => {
    expect(GAME_TYPES).toEqual(['raiders', 'computer']);
  });

  it('plays slot 0 alone against the raiders', () => {
    expect(matchPlayers('raiders', 3)).toEqual({ players: [0], raids: true });
  });

  it('adds the computer in slot 1 and turns the raids off', () => {
    expect(matchPlayers('computer', 3)).toEqual({ players: [0, 1], raids: false });
  });

  it('falls back to the raiders on a map with room for one castle only', () => {
    expect(matchPlayers('computer', 1)).toEqual({ players: [0], raids: true });
  });
});
