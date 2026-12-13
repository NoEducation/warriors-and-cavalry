import { describe, expect, it } from 'vitest';
import { enemiesOf } from '../src/ai/enemies-of';
import { playingWorld, warWorld } from './match-world';

describe('enemiesOf', () => {
  it('names the other slot in a war', () => {
    expect(enemiesOf(warWorld(), 1)).toEqual([0]);
    expect(enemiesOf(warWorld(), 0)).toEqual([1]);
  });

  it('names the other playing slot in a raid match too', () => {
    expect(enemiesOf(playingWorld(), 0)).toEqual([1]);
  });
});
