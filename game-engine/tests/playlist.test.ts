import { describe, expect, it } from 'vitest';
import { nextRound } from '../src/audio/playlist';

const TRACKS = ['a', 'b', 'c'];

describe('nextRound', () => {
  it('plays every track once a round', () => {
    for (const roll of [0, 0.3, 0.6, 0.99]) expect([...nextRound(TRACKS, null, () => roll)].sort()).toEqual(TRACKS);
  });

  it('never opens with the track that just ended', () => {
    for (const last of TRACKS)
      for (const roll of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) expect(nextRound(TRACKS, last, () => roll)[0]).not.toBe(last);
  });

  it('repeats a playlist of one', () => {
    expect(nextRound(['a'], 'a', () => 0)).toEqual(['a']);
  });
});
