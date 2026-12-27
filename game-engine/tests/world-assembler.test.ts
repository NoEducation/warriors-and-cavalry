import { describe, expect, it } from 'vitest';
import { WorldAssembler } from '../src/game/world-assembler';
import { WorldGenJob, type WorldGenResult } from '../src/game/world-gen-job';
import { RESOURCE_KINDS } from '../src/sim/resource-kind';
import { worldChecksum } from '../src/sim/world-checksum';

const AREA = { slot: 0, cx: 48, cy: 48, radius: 24 };
const AREA_1 = { slot: 1, cx: 20, cy: 20, radius: 10 };

function result(homeAreas: WorldGenResult['homeAreas']): WorldGenResult {
  return { ...new WorldGenJob().run({ seed: 7, width: 96, height: 96 }, () => {}), homeAreas };
}

describe('WorldAssembler', () => {
  it.each([['easy', 15], ['medium', 6], ['hard', 3]] as const)('sets the %s peaceful opening', (level, minutes) => {
    const { world } = new WorldAssembler().assemble(result([AREA]), undefined, 'peaceful', 0, level);
    expect(world.opening?.ticksLeft).toBe(minutes * 600);
    expect(world.players).toEqual([0]);
  });

  it('makes a match world with the opening time when the map has home areas', () => {
    const { world } = new WorldAssembler().assemble(result([AREA]), 1800);
    expect(world.opening).toEqual({ phase: 'opening', ticksLeft: 1800, placed: [false] });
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

  it('starts everyone on the site and in the team of their seat, the free sites being open land', () => {
    const areas = [AREA, AREA_1, { slot: 2, cx: 70, cy: 20, radius: 10 }];
    const seats = [
      { slot: 2, team: 1, computer: null },
      { slot: 0, team: 3, computer: 'hard' },
    ] as const;
    const { world, computers } = new WorldAssembler().assemble(result(areas), 1800, 'computer', 0, 'medium', seats);
    expect(world.players).toEqual([0, 2]);
    expect(world.homeSlot).toBe(2);
    expect(world.teamOf(0)).toBe(3);
    expect(world.homeAreas.map((area) => area.slot)).toEqual([0, 2]);
    expect(computers).toEqual([{ slot: 0, level: 'hard' }]);
  });

  it('falls back to a world without a match when the map has no home area', () => {
    const { world } = new WorldAssembler().assemble(result([]), 1800);
    expect(world.opening).toBeNull();
  });

  it('plays the world from the home slot it is given (slot 0 by default)', () => {
    expect(new WorldAssembler().assemble(result([AREA, AREA_1]), 1800, 'computer').world.homeSlot).toBe(0);
    expect(new WorldAssembler().assemble(result([AREA, AREA_1]), 1800, 'computer', 1).world.homeSlot).toBe(1);
  });

  it('makes worlds for home slots 0 and 1 of one seed that are the same world', () => {
    const zero = new WorldAssembler().assemble(result([AREA, AREA_1]), 1800, 'computer', 0).world;
    const one = new WorldAssembler().assemble(result([AREA, AREA_1]), 1800, 'computer', 1).world;
    for (const slot of [0, 1]) {
      for (const kind of RESOURCE_KINDS) expect(one.economyOf(slot)?.amount(kind)).toBe(zero.economyOf(slot)?.amount(kind));
    }
    expect(worldChecksum(one)).toBe(worldChecksum(zero));
    for (let i = 0; i < 300; i++) {
      zero.tick();
      one.tick();
    }
    expect(worldChecksum(one)).toBe(worldChecksum(zero));
  });

  it('honours the level in a raiders match', () => {
    expect(new WorldAssembler().assemble(result([AREA]), 1800, 'raiders', 0, 'hard').world.raidLevel).toBe('hard');
  });

  it('keeps Medium raids in a computer game on a one-home map', () => {
    expect(new WorldAssembler().assemble(result([AREA]), 1800, 'computer', 0, 'easy').world.raidLevel).toBe('medium');
    expect(new WorldAssembler().assemble(result([AREA, AREA_1]), 1800, 'computer', 0, 'easy').world.raidLevel).toBe('medium');
  });
});
