import { describe, expect, it } from 'vitest';
import { COMBAT_CONFIG } from '../src/sim/combat-config';
import type { Level } from '../src/sim/level';
import { ObjectKind } from '../src/sim/object-kind';
import { RAID_STRENGTHS } from '../src/sim/raid-strength';
import { matchSetup, matchWorld } from './match-world';
import type { World } from '../src/sim/world';

/** A world whose single-player match has raids at `level` and whose opening has ended, so the raid timer runs. */
function raidWorld(level: Level): World {
  const world = matchWorld({ ...matchSetup(), players: [0], raids: true, raidStrength: level });
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 });
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Granary, tx: 27, ty: 22 });
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Stockpile, tx: 22, ty: 27 });
  if (world.opening?.phase !== 'playing') throw new Error('opening not ended');
  return world;
}

/** Ticks `world` `ticks` times and returns the raiders alive afterwards. */
function raidersAfter(world: World, ticks: number): number {
  for (let i = 0; i < ticks; i++) world.tick();
  return world.raids.raidersAlive;
}

describe('raid strength in a match world', () => {
  it('a hard world sends 3 raiders exactly firstWaveTicks after the timer starts', () => {
    const world = raidWorld('hard');
    expect(world.raids.ticksToNextWave).toBe(RAID_STRENGTHS.hard.firstWaveTicks);
    expect(raidersAfter(world, RAID_STRENGTHS.hard.firstWaveTicks - 1)).toBe(0);
    expect(raidersAfter(world, 1)).toBe(3);
  });

  it('a medium world sends 2 raiders at COMBAT_CONFIG.firstWaveTicks', () => {
    const world = raidWorld('medium');
    expect(world.raids.ticksToNextWave).toBe(COMBAT_CONFIG.firstWaveTicks);
    expect(raidersAfter(world, COMBAT_CONFIG.firstWaveTicks - 1)).toBe(0);
    expect(raidersAfter(world, 1)).toBe(2);
  });
});
