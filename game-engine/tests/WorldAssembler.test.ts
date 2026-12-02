import { describe, expect, it } from 'vitest';
import { WorldAssembler } from '../src/game/WorldAssembler';
import { WorldGenJob, type WorldGenResult } from '../src/game/WorldGenJob';

const AREA = { slot: 0, cx: 48, cy: 48, radius: 24 };

function result(homeAreas: WorldGenResult['homeAreas']): WorldGenResult {
  return { ...new WorldGenJob().run({ seed: 7, width: 96, height: 96 }, () => {}), homeAreas };
}

describe('WorldAssembler', () => {
  it('makes a match world with the opening time when the map has home areas', () => {
    const { world } = new WorldAssembler().assemble(result([AREA]), 1800);
    expect(world.opening).toEqual({ phase: 'opening', ticksLeft: 1800, placed: [false, false, false] });
    expect(world.homeAreas).toEqual([AREA]);
  });

  it('falls back to a world without a match when the map has no home area', () => {
    const { world } = new WorldAssembler().assemble(result([]), 1800);
    expect(world.opening).toBeNull();
  });
});
