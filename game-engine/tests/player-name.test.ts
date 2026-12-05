import { describe, expect, it } from 'vitest';
import { cleanPlayerName, loadPlayerName, type NameStorage, savePlayerName } from '../src/game/player-name';

function memory(): NameStorage {
  const values = new Map<string, string>();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) };
}

describe('player name', () => {
  it('is Player until one is saved, then the saved one', () => {
    const storage = memory();
    expect(loadPlayerName(storage)).toBe('Player');
    savePlayerName('  Ann  ', storage);
    expect(loadPlayerName(storage)).toBe('Ann');
  });

  it('is cleaned: trimmed, at most 32 characters, never blank', () => {
    expect(cleanPlayerName('   ')).toBe('Player');
    expect(cleanPlayerName('x'.repeat(40))).toHaveLength(32);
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
    expect(loadPlayerName(blocked)).toBe('Player');
    expect(() => savePlayerName('Ann', blocked)).not.toThrow();
    expect(loadPlayerName(null)).toBe('Player');
  });
});
