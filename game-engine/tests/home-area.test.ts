import { describe, expect, it } from 'vitest';
import { Footprint } from '../src/sim/footprint';
import { footprintInside, footprintTouches, type HomeArea, tileInArea } from '../src/sim/home-area';

const AREA: HomeArea = { slot: 0, cx: 10, cy: 10, radius: 2 };

describe('homeArea', () => {
  it('counts a tile inside when its distance to the centre is at most the radius', () => {
    expect(tileInArea(AREA, 12, 10)).toBe(true);
    expect(tileInArea(AREA, 12, 11)).toBe(false);
  });

  it('has a footprint inside only when every tile is inside', () => {
    expect(footprintInside(AREA, new Footprint(9, 9, 2, 2))).toBe(true);
    expect(footprintInside(AREA, new Footprint(9, 9, 4, 4))).toBe(false);
  });

  it('has a footprint touch the area when any tile is inside', () => {
    expect(footprintTouches(AREA, new Footprint(11, 9, 4, 4))).toBe(true);
    expect(footprintTouches(AREA, new Footprint(13, 13, 2, 2))).toBe(false);
  });
});
