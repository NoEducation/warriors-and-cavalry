import { describe, expect, it } from 'vitest';
import type { Level } from '../src/sim/level';
import { worldChecksum } from '../src/sim/world-checksum';
import { matchSetup, matchWorld } from './match-world';

describe('the world checksum of a match', () => {
  it('is equal for two worlds with the same setup', () => {
    expect(worldChecksum(matchWorld(matchSetup(100)))).toBe(worldChecksum(matchWorld(matchSetup(100))));
  });

  it('covers the opening time left', () => {
    expect(worldChecksum(matchWorld(matchSetup(100)))).not.toBe(worldChecksum(matchWorld(matchSetup(200))));
  });

  it('covers the home areas', () => {
    const [, slot1] = matchSetup(100).homeAreas;
    const moved = { ...matchSetup(100), homeAreas: [{ slot: 0, cx: 31, cy: 30, radius: 24 }, slot1] };
    expect(worldChecksum(matchWorld(matchSetup(100)))).not.toBe(worldChecksum(matchWorld(moved)));
  });

  it('tells a match world from one without a match', () => {
    expect(worldChecksum(matchWorld(null))).not.toBe(worldChecksum(matchWorld(matchSetup(100))));
  });

  it('covers the raider level, with medium the same as none', () => {
    const sum = (raidStrength?: Level): number => worldChecksum(matchWorld({ ...matchSetup(100), raidStrength }));
    expect(sum('medium')).toBe(sum());
    expect(sum('hard')).not.toBe(sum());
  });
});
