import { describe, expect, it } from 'vitest';
import { type Listener, placeSound } from '../src/audio/sound-math';

const listener = (heading = 0): Listener => ({ x: 10, z: 10, radius: 8, heading });

describe('placeSound', () => {
  it('plays full and centred at the focus', () => {
    expect(placeSound({ x: 10, z: 10 }, listener())).toEqual({ gain: 1, pan: 0 });
  });

  it('fades with distance: half way out is half as loud, at and past the radius silent', () => {
    expect(placeSound({ x: 10, z: 14 }, listener()).gain).toBeCloseTo(0.5);
    expect(placeSound({ x: 10, z: 18 }, listener()).gain).toBe(0);
    expect(placeSound({ x: 30, z: 10 }, listener()).gain).toBe(0);
  });

  it('pans a sound on screen right to the right, and the other way once the camera turns round', () => {
    // At heading 0 screen right is +x.
    expect(placeSound({ x: 17.9, z: 10 }, listener()).pan).toBeCloseTo(17.9 / 8 - 10 / 8, 5);
    expect(placeSound({ x: 14, z: 10 }, listener()).pan).toBeCloseTo(0.5);
    expect(placeSound({ x: 14, z: 10 }, listener(Math.PI)).pan).toBeCloseTo(-0.5);
    expect(placeSound({ x: 10, z: 14 }, listener()).pan).toBeCloseTo(0);
  });

  it('plays a sound heard everywhere full and centred', () => {
    expect(placeSound(null, listener())).toEqual({ gain: 1, pan: 0 });
  });
});
