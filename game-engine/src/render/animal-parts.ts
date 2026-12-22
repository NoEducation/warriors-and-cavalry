// The parts deer and wolves are drawn from, where their joints sit on the body, and the pieces each part is built of.
import { AnimalPart } from './figure/animal-part';
import { DEER_PARTS } from './figure/deer-parts';
import type { PartShape } from './figure/part-piece';
import { WOLF_PARTS } from './figure/wolf-parts';

export { AnimalPart } from './figure/animal-part';

/** Joint positions in body space (feet at y = 0, facing +z, x to the animal's left). */
export interface AnimalJoints {
  /** Height of the hips and shoulders, their sideways offset, and how far the front and hind legs are from the middle. */
  readonly hipY: number;
  readonly hipSide: number;
  readonly frontZ: number;
  readonly hindZ: number;
  /** The knee or hock below the hip. */
  readonly kneeY: number;
  /** Where the neck (or, without `poll`, the head) and the tail attach. */
  readonly neck: readonly [number, number, number];
  readonly tail: readonly [number, number, number];
  /** Where the head sits on the neck, in neck space; null when head and neck are one part. */
  readonly poll: readonly [number, number, number] | null;
}

export const DEER_JOINTS: AnimalJoints = Object.freeze({
  hipY: 0.38,
  hipSide: 0.048,
  frontZ: 0.155,
  hindZ: -0.19,
  kneeY: -0.19,
  neck: [0, 0.52, 0.185] as const,
  tail: [0, 0.55, -0.245] as const,
  poll: [0, 0.222, 0.1] as const,
});

export const WOLF_JOINTS: AnimalJoints = Object.freeze({
  hipY: 0.24,
  hipSide: 0.05,
  frontZ: 0.16,
  hindZ: -0.16,
  kneeY: -0.115,
  neck: [0, 0.43, 0.262] as const,
  tail: [0, 0.375, -0.236] as const,
  poll: null,
});

/** The pieces of each part, in that part's own space: its joint at the origin (bodies: the animal's origin), facing +z. */
export const ANIMAL_PART_PIECES: Readonly<Record<AnimalPart, PartShape>> = Object.freeze({ ...DEER_PARTS, ...WOLF_PARTS });
