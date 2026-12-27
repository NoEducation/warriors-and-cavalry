import { describe, expect, it } from 'vitest';
import { GAME_TYPE_ENTRIES, GAME_TYPES, matchPlayers, parseGameType, setupTypeIn } from '../src/game/game-type';
import { matchSetup, matchWorld, openSlotZero } from './match-world';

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
  it('offers practice alongside both opponents and online play', () => {
    expect(GAME_TYPE_ENTRIES.map((e) => e.value)).toEqual(['computer', 'raiders', 'peaceful', 'online']);
    expect(GAME_TYPE_ENTRIES.filter((e) => e.primary).map((e) => e.value)).toEqual(['computer']);
  });
});

describe('matchPlayers', () => {
  it('recognises a shareable peaceful setup', () => {
    expect(GAME_TYPES).toEqual(['raiders', 'computer', 'peaceful', 'online']);
    expect(setupTypeIn('?seed=4&mode=peaceful')).toBe('peaceful');
  });

  it('keeps practice free of rivals and raids after the castle goes up', () => {
    const players = matchPlayers('peaceful', 2);
    expect(matchPlayers('peaceful', 1)).toEqual(players);
    const world = openSlotZero(matchWorld({ ...matchSetup(), ...players }));
    expect(world.players).toEqual([0]);
    expect(world.isWar).toBe(false);
    expect(world.raids.ticksToNextWave).toBeNull();
  });

  it('plays slots 0 and 1 without raids online', () => {
    expect(matchPlayers('online', 3)).toEqual({ players: [0, 1], teams: [1, 2], computers: [], raids: false, raidStrength: 'medium' });
  });

  it('plays slot 0 alone against the raiders', () => {
    expect(matchPlayers('raiders', 3)).toEqual({ players: [0], computers: [], raids: true, raidStrength: 'medium' });
  });

  it('adds the computer in slot 1 and turns the raids off', () => {
    expect(matchPlayers('computer', 3)).toEqual({
      players: [0, 1], teams: [1, 2], computers: [{ slot: 1, level: 'medium' }], raids: false, raidStrength: 'medium' });
  });

  it('falls back to the raiders on a map with room for one castle only', () => {
    expect(matchPlayers('computer', 1)).toEqual({ players: [0], computers: [], raids: true, raidStrength: 'medium' });
  });
});

describe('matchPlayers with a level', () => {
  it('carries the level into a raiders game', () => {
    expect(matchPlayers('raiders', 2, 'hard')).toEqual({ players: [0], computers: [], raids: true, raidStrength: 'hard' });
  });
  it('keeps Medium raids for a computer game on a one-home map', () => {
    expect(matchPlayers('computer', 1, 'hard')).toEqual({ players: [0], computers: [], raids: true, raidStrength: 'medium' });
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
