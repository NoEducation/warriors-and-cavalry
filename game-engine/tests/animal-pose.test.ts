import { describe, expect, it } from 'vitest';
import { animalPose } from '../src/render/animal-pose';
import { AnimalKind } from '../src/sim/animal-kind';

const times = Array.from({ length: 200 }, (_, i) => i * 0.25);

describe('animalPose', () => {
  it('swings the legs of a moving deer with the distance walked and keeps its head up', () => {
    const a = animalPose(AnimalKind.Deer, true, 0.1, 3, 7);
    const b = animalPose(AnimalKind.Deer, true, 0.25, 3, 7);
    expect(a.headDip).toBe(0);
    expect(a.sit).toBe(0);
    expect(a.legSwing).not.toBeCloseTo(b.legSwing);
  });

  it('lets a still deer graze at some times and not at others', () => {
    const dips = times.map((t) => animalPose(AnimalKind.Deer, false, 0, t, 5).headDip);
    expect(dips.some((d) => d > 0)).toBe(true);
    expect(dips.some((d) => d === 0)).toBe(true);
    expect(times.every((t) => animalPose(AnimalKind.Deer, false, 0, t, 5).sit === 0)).toBe(true);
  });

  it('lets a still wolf sit at some times and stand at others', () => {
    const sits = times.map((t) => animalPose(AnimalKind.Wolf, false, 0, t, 9).sit);
    expect(sits.some((s) => s === 1)).toBe(true);
    expect(sits.some((s) => s === 0)).toBe(true);
  });

  it('gives only finite values', () => {
    for (const kind of [AnimalKind.Deer, AnimalKind.Wolf]) {
      for (const moving of [true, false]) {
        for (const t of times) {
          const pose = animalPose(kind, moving, t * 0.3, t, 3);
          expect([pose.legSwing, pose.headDip, pose.sit].every(Number.isFinite)).toBe(true);
        }
      }
    }
  });
});
