import { describe, expect, it } from 'vitest';
import { SkyClock } from '../src/render/sky-clock';
import { MapGenerator } from '../src/sim/map-generator';
import { tickAtHour } from '../src/sim/daylight';

describe('SkyClock', () => {
  it("follows the world's own time until an hour is held", () => {
    const world = new MapGenerator().generate({ seed: 1, width: 32, height: 32 });
    const sky = new SkyClock();
    expect(sky.darkness(world)).toBe(0); // a new world starts in the morning
    sky.hold(tickAtHour(23));
    expect(sky.darkness(world)).toBe(1);
    sky.hold(tickAtHour(12));
    expect(sky.darkness(world, 0.5)).toBe(0);
  });
});
