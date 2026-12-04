// The parts deer and wolves are drawn from, where their joints sit on the body, and the boxes each part is built of.
import type { PartPiece } from './peasant-parts';

/** Each part is one instanced mesh for all animals; the number is only an id. */
export const AnimalPart = {
  DeerBody: 0,
  DeerHead: 1,
  DeerLeg: 2,
  Antlers: 3,
  DeerTail: 4,
  WolfBody: 5,
  WolfHead: 6,
  WolfLeg: 7,
  WolfTail: 8,
} as const;
export type AnimalPart = (typeof AnimalPart)[keyof typeof AnimalPart];

/** Joint positions in body space (feet at y = 0, facing +z, x to the animal's left). */
export interface AnimalJoints {
  /** Height of the hips and shoulders, their sideways offset, and how far the front and hind legs are from the middle. */
  readonly hipY: number;
  readonly hipSide: number;
  readonly frontZ: number;
  readonly hindZ: number;
  /** Where the head and the tail attach. */
  readonly neck: readonly [number, number, number];
  readonly tail: readonly [number, number, number];
}

export const DEER_JOINTS: AnimalJoints = Object.freeze({
  hipY: 0.36,
  hipSide: 0.07,
  frontZ: 0.2,
  hindZ: -0.2,
  neck: [0, 0.56, 0.22] as const,
  tail: [0, 0.58, -0.25] as const,
});

export const WOLF_JOINTS: AnimalJoints = Object.freeze({
  hipY: 0.24,
  hipSide: 0.06,
  frontZ: 0.16,
  hindZ: -0.16,
  neck: [0, 0.38, 0.22] as const,
  tail: [0, 0.4, -0.23] as const,
});

const COLORS = Object.freeze({
  deerBody: 0x8a5a33,
  deerLeg: 0x7a4e2b,
  deerBelly: 0xc9a982,
  hoof: 0x2e2218,
  deerTail: 0xe8dcc8,
  antlers: 0xd9c7a0,
  nose: 0x2a1c14,
  wolf: 0x6f6f6a,
  wolfPale: 0x8d8d86,
  wolfTail: 0x55554f,
  eyes: 0x2a1c14,
});

function piece(cx: number, cz: number, w: number, d: number, y0: number, y1: number, color: number, taper = 1): PartPiece {
  return { cx, cz, w, d, y0, y1, color, taper };
}

/** The boxes of each part, in that part's own space: its joint at the origin (bodies: the animal's origin), facing +z. */
export const ANIMAL_PART_PIECES: Readonly<Record<AnimalPart, readonly PartPiece[]>> = Object.freeze({
  [AnimalPart.DeerBody]: [
    piece(0, 0, 0.24, 0.52, 0.34, 0.6, COLORS.deerBody, 0.92),
    piece(0, 0, 0.2, 0.46, 0.3, 0.34, COLORS.deerBelly),
  ],
  [AnimalPart.DeerHead]: [
    piece(0, 0.03, 0.1, 0.1, 0, 0.2, COLORS.deerBody, 0.8),
    piece(0, 0.08, 0.11, 0.2, 0.17, 0.3, COLORS.deerBody, 0.9),
    piece(0, 0.19, 0.06, 0.04, 0.18, 0.23, COLORS.nose),
  ],
  [AnimalPart.DeerLeg]: [piece(0, 0, 0.06, 0.06, -0.3, 0, COLORS.deerLeg), piece(0, 0, 0.065, 0.07, -0.36, -0.3, COLORS.hoof)],
  [AnimalPart.Antlers]: [
    piece(-0.04, 0.03, 0.025, 0.025, 0.3, 0.42, COLORS.antlers, 0.7),
    piece(0.04, 0.03, 0.025, 0.025, 0.3, 0.42, COLORS.antlers, 0.7),
    piece(-0.06, 0.03, 0.04, 0.02, 0.38, 0.41, COLORS.antlers),
    piece(0.06, 0.03, 0.04, 0.02, 0.38, 0.41, COLORS.antlers),
  ],
  [AnimalPart.DeerTail]: [piece(0, -0.02, 0.06, 0.05, 0, 0.1, COLORS.deerTail, 0.7)],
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
