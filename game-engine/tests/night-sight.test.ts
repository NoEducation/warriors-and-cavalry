import { describe, expect, it } from 'vitest';
import { PlayerSight } from '../src/sim/player-sight';
import { SIGHT_CONFIG } from '../src/sim/sight-config';
import { UnitKind } from '../src/sim/unit-kind';
import { playingWorld } from './match-world';

describe('sight at night', () => {
  it('shrinks to the night share after dusk, keeps the land explored, and grows back by day', () => {
    const world = playingWorld();
    world.spawnUnit(0, UnitKind.LightCavalry, 80, 30);
    const sight = new PlayerSight(world);
    const day = SIGHT_CONFIG.units[UnitKind.LightCavalry]!;
    const night = Math.round(day * SIGHT_CONFIG.nightShare);
    const farthest = (): number => {
      let reach = 0;
      while (sight.sees(80 + reach + 1, 30)) reach++;
      return reach;
    };
    const playTo = (tick: number): void => {
      while (world.tickCount < tick) {
        world.tick();
        sight.refresh(world);
      }
    };
    expect(farthest()).toBe(day);
    playTo(1600); // 22:00
    expect(farthest()).toBe(night);
    expect(sight.explored(80 + day, 30)).toBe(true);
    playTo(2440); // 06:24
    expect(farthest()).toBe(day);
  });
});
