import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import { cleanPlayerName, loadPlayerName, type NameStorage, savePlayerName } from '../src/game/player-name';

function memory(): NameStorage {
  const values = new Map<string, string>();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) };
}

describe('player name', () => {
  it("is the default, in the player's language, until one is saved, then the saved one", () => {
    const storage = memory();
    expect(loadPlayerName(EN.lobby.defaultPlayer, storage)).toBe('Player');
    expect(loadPlayerName(PL.lobby.defaultPlayer, storage)).toBe('Gracz');
    savePlayerName('  Ann  ', 'Player', storage);
    expect(loadPlayerName('Gracz', storage)).toBe('Ann');
  });

  it('is cleaned: trimmed, at most 32 characters, never blank', () => {
    expect(cleanPlayerName('   ', 'Gracz')).toBe('Gracz');
    expect(cleanPlayerName('x'.repeat(40), 'Player')).toHaveLength(32);
  });

  it('falls back when storage throws or is missing', () => {
    const blocked: NameStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadPlayerName('Player', blocked)).toBe('Player');
    expect(() => savePlayerName('Ann', 'Player', blocked)).not.toThrow();
    expect(loadPlayerName('Gracz', null)).toBe('Gracz');
  });
});
