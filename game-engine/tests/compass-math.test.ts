import { describe, expect, it } from 'vitest';
import { compassName, screenAngleDeg } from '../src/ui/compass-math';

describe('compassName', () => {
  it('names the eight directions, y growing southward', () => {
    expect(compassName(0, -5)).toBe('north');
    expect(compassName(4, -4)).toBe('north-east');
    expect(compassName(3, 0)).toBe('east');
    expect(compassName(2, 2)).toBe('south-east');
    expect(compassName(0, 1)).toBe('south');
    expect(compassName(-1, 1)).toBe('south-west');
    expect(compassName(-7, 0.5)).toBe('west');
    expect(compassName(-1, -1)).toBe('north-west');
  });
});

describe('screenAngleDeg', () => {
  it('points up at north with the camera unturned, clockwise for east, south and west', () => {
    expect(screenAngleDeg(0, -1, 0)).toBeCloseTo(0);
    expect(screenAngleDeg(1, 0, 0)).toBeCloseTo(90);
    expect(Math.abs(screenAngleDeg(0, 1, 0))).toBeCloseTo(180);
    expect(screenAngleDeg(-1, 0, 0)).toBeCloseTo(-90);
  });

  it('turns with the camera: after a quarter turn left (Q), north is on the right of the screen', () => {
    expect(screenAngleDeg(0, -1, Math.PI / 2)).toBeCloseTo(90);
    expect(screenAngleDeg(-1, 0, Math.PI / 2)).toBeCloseTo(0);
  });
});
