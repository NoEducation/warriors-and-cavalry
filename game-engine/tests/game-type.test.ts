import { describe, expect, it } from 'vitest';
import { GAME_TYPE_ENTRIES, GAME_TYPES, matchPlayers, parseGameType, setupTypeIn } from '../src/game/game-type';

describe('parseGameType', () => {
  it('reads the game type from the mode parameter', () => {
    expect(parseGameType('?seed=5&mode=computer')).toBe('computer');
    expect(parseGameType('?mode=raiders')).toBe('raiders');
    expect(parseGameType('?mode=online')).toBe('online');
  });

  it.each(['', '?seed=5', '?mode=', '?mode=Computer', '?mode=pirates', '?mode= computer'])(
    'falls back to the computer for %j',
    (search) => {
      expect(parseGameType(search)).toBe('computer');
    },
  );
});

describe('GAME_TYPE_ENTRIES', () => {
  it('offers the computer first, as the only primary entry, then the raiders and online', () => {
    expect(GAME_TYPE_ENTRIES.map((e) => e.value)).toEqual(['computer', 'raiders', 'online']);
    expect(GAME_TYPE_ENTRIES.filter((e) => e.primary).map((e) => e.value)).toEqual(['computer']);
  });
});

describe('matchPlayers', () => {
  it('lists raiders first, then the computer, then online', () => {
    expect(GAME_TYPES).toEqual(['raiders', 'computer', 'online']);
  });

  it('plays slots 0 and 1 without raids online', () => {
    expect(matchPlayers('online', 3)).toEqual({ players: [0, 1], raids: false, raidStrength: 'medium' });
  });

  it('plays slot 0 alone against the raiders', () => {
    expect(matchPlayers('raiders', 3)).toEqual({ players: [0], raids: true, raidStrength: 'medium' });
  });

  it('adds the computer in slot 1 and turns the raids off', () => {
    expect(matchPlayers('computer', 3)).toEqual({ players: [0, 1], raids: false, raidStrength: 'medium' });
  });

  it('falls back to the raiders on a map with room for one castle only', () => {
    expect(matchPlayers('computer', 1)).toEqual({ players: [0], raids: true, raidStrength: 'medium' });
  });
});

describe('matchPlayers with a level', () => {
  it('carries the level into a raiders game', () => {
    expect(matchPlayers('raiders', 2, 'hard')).toEqual({ players: [0], raids: true, raidStrength: 'hard' });
  });
  it('keeps Medium raids for a computer game on a one-home map', () => {
    expect(matchPlayers('computer', 1, 'hard')).toEqual({ players: [0], raids: true, raidStrength: 'medium' });
  });
  it('keeps Medium for a computer game', () => {
    expect(matchPlayers('computer', 2, 'hard').raidStrength).toBe('medium');
  });
});

describe('setupTypeIn', () => {
  it('names the types with a setup screen only', () => {
    expect(setupTypeIn('?mode=raiders')).toBe('raiders');
    expect(setupTypeIn('?mode=computer')).toBe('computer');
    expect(setupTypeIn('?mode=online')).toBeNull();
    expect(setupTypeIn('')).toBeNull();
  });
});
