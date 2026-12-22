// The parts deer and wolves are drawn from, where their joints sit on the body, and the pieces each part is built of.
import { AnimalPart } from './figure/animal-part';
import { DEER_PARTS } from './figure/deer-parts';
import { type PartShape, piece } from './figure/part-piece';

export { AnimalPart } from './figure/animal-part';

/** Joint positions in body space (feet at y = 0, facing +z, x to the animal's left). */
export interface AnimalJoints {
  /** Height of the hips and shoulders, their sideways offset, and how far the front and hind legs are from the middle. */
  readonly hipY: number;
  readonly hipSide: number;
  readonly frontZ: number;
  readonly hindZ: number;
  /** The knee or hock below the hip, or null for a leg in one piece. */
  readonly kneeY: number | null;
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
  hipSide: 0.06,
  frontZ: 0.16,
  hindZ: -0.16,
  kneeY: null,
  neck: [0, 0.38, 0.22] as const,
  tail: [0, 0.4, -0.23] as const,
  poll: null,
});

const COLORS = Object.freeze({
  wolf: 0x6f6f6a,
  wolfPale: 0x8d8d86,
  wolfTail: 0x55554f,
  eyes: 0x2a1c14,
});

/** The pieces of each part, in that part's own space: its joint at the origin (bodies: the animal's origin), facing +z. */
export const ANIMAL_PART_PIECES: Readonly<Record<AnimalPart, PartShape>> = Object.freeze({
  ...DEER_PARTS,
  [AnimalPart.WolfBody]: [
    piece(0, 0, 0.2, 0.46, 0.22, 0.42, COLORS.wolf, 0.92),
    piece(0, 0.1, 0.22, 0.2, 0.26, 0.4, COLORS.wolfPale),
  ],
  [AnimalPart.WolfHead]: [
    piece(0, 0.07, 0.12, 0.2, 0, 0.14, COLORS.wolf, 0.9),
    piece(0, 0.2, 0.07, 0.12, 0.01, 0.07, COLORS.wolfPale),
    piece(0, 0.28, 0.04, 0.02, 0.04, 0.07, COLORS.eyes),
    piece(-0.04, 0.02, 0.03, 0.03, 0.14, 0.2, COLORS.wolfTail, 0.5),
    piece(0.04, 0.02, 0.03, 0.03, 0.14, 0.2, COLORS.wolfTail, 0.5),
  ],
  [AnimalPart.WolfLeg]: [piece(0, 0, 0.06, 0.07, -0.24, 0, COLORS.wolf), piece(0, 0.01, 0.065, 0.09, -0.24, -0.2, COLORS.wolfTail)],
  [AnimalPart.WolfTail]: [piece(0, -0.04, 0.06, 0.1, -0.2, 0.02, COLORS.wolfTail, 0.6)],
});
