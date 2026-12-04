import { describe, expect, it } from 'vitest';
import { WorldAssembler } from '../src/game/world-assembler';
import { WorldGenJob, type WorldGenResult } from '../src/game/world-gen-job';

const AREA = { slot: 0, cx: 48, cy: 48, radius: 24 };
const AREA_1 = { slot: 1, cx: 20, cy: 20, radius: 10 };

function result(homeAreas: WorldGenResult['homeAreas']): WorldGenResult {
  return { ...new WorldGenJob().run({ seed: 7, width: 96, height: 96 }, () => {}), homeAreas };
}

describe('WorldAssembler', () => {
  it('makes a match world with the opening time when the map has home areas', () => {
    const { world } = new WorldAssembler().assemble(result([AREA]), 1800);
    expect(world.opening).toEqual({ phase: 'opening', ticksLeft: 1800, placed: [false, false, false] });
    expect(world.homeAreas).toEqual([AREA]);
  });

  it('makes a raiders match for slot 0 alone by default', () => {
    const { world } = new WorldAssembler().assemble(result([AREA, AREA_1]), 1800);
    expect(world.players).toEqual([0]);
  });

  it('adds the computer in slot 1, without raids, for a game against the computer', () => {
    const { world } = new WorldAssembler().assemble(result([AREA, AREA_1]), 1800, 'computer');
    expect(world.players).toEqual([0, 1]);
    expect(world.openingOf(1)?.phase).toBe('opening');
    for (let i = 0; i < 1810; i++) world.tick();
    expect(world.raids.ticksToNextWave).toBeNull();
  });

  it('falls back to a world without a match when the map has no home area', () => {
    const { world } = new WorldAssembler().assemble(result([]), 1800);
    expect(world.opening).toBeNull();
  });
});
