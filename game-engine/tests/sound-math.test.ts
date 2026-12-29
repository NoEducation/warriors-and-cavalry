import { describe, expect, it } from 'vitest';
import { AUDIO_CONFIG } from '../src/audio/audio-config';
import { type Listener, placeSound } from '../src/audio/sound-math';

const listener = (heading = 0): Listener => ({ x: 10, z: 10, radius: 8, distance: 20, heading });

describe('placeSound', () => {
  const { maxPan, nearHz, farHz } = AUDIO_CONFIG;

  it('plays full, clear and centred at the focus of a close camera', () => {
    const placed = placeSound({ x: 10, z: 10 }, listener());
    expect(placed).toMatchObject({ gain: 1, pan: 0 });
    expect(placed.cutoffHz).toBeCloseTo(nearHz);
  });

  it('fades with distance: half way out is less than half as loud, at and past the radius silent', () => {
    const half = placeSound({ x: 10, z: 14 }, listener()).gain;
    expect(half).toBeGreaterThan(0.2);
    expect(half).toBeLessThan(0.5);
    expect(placeSound({ x: 10, z: 18 }, listener()).gain).toBe(0);
    expect(placeSound({ x: 30, z: 10 }, listener()).gain).toBe(0);
  });

  it('loses its high tones on the way', () => {
    const cutoff = (z: number): number => placeSound({ x: 10, z }, listener()).cutoffHz;
    expect(cutoff(12)).toBeLessThan(nearHz);
    expect(cutoff(16)).toBeLessThan(cutoff(12));
    expect(cutoff(18)).toBeCloseTo(farHz);
  });

  it('grows quieter as the camera draws away', () => {
    const gainFrom = (distance: number): number => placeSound({ x: 10, z: 10 }, { ...listener(), distance }).gain;
    expect(gainFrom(AUDIO_CONFIG.fullDistance)).toBe(1);
    expect(gainFrom(60)).toBeLessThan(1);
    expect(gainFrom(160)).toBeLessThan(gainFrom(60));
  });

  it('pans a sound on screen right to the right, and the other way once the camera turns round', () => {
    // At heading 0 screen right is +x.
    expect(placeSound({ x: 17.9, z: 10 }, listener()).pan).toBeCloseTo((7.9 / 8) * maxPan, 5);
    expect(placeSound({ x: 14, z: 10 }, listener()).pan).toBeCloseTo(0.5 * maxPan);
    expect(placeSound({ x: 14, z: 10 }, listener(Math.PI)).pan).toBeCloseTo(-0.5 * maxPan);
    expect(placeSound({ x: 10, z: 14 }, listener()).pan).toBeCloseTo(0);
  });

  it('plays a sound heard everywhere full, clear and centred, however far the camera', () => {
    expect(placeSound(null, { ...listener(), distance: 160 })).toEqual({ gain: 1, pan: 0, cutoffHz: nearHz });
  });
});
