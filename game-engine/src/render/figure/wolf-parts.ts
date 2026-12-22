// A wolf: a lean body with a deep chest and a thick ruff, a long muzzle, a bushy tail, and legs in two halves.
import type { FigureProfile, Ring } from '../figure-profile';
import { AnimalPart } from './animal-part';
import { piece } from './part-piece';

const COLORS = Object.freeze({
  coat: 0x66625a, back: 0x4e4a44, pale: 0x98917f, leg: 0x7a7467, paw: 0x57524a, nose: 0x191614, eye: 0xb08a34, tip: 0x2e2b28,
});
/** Rings that run forward (+z) instead of up; a ring's `forward` value then lowers it. */
const FORWARD = [Math.PI / 2, 0, 0] as const;
const SNOUT = [Math.PI / 2 + 0.16, 0, 0] as const;

/** The trunk from rump to chest: distance forward, width, depth, and how far below its line it hangs. */
const TRUNK = [
  [-0.25, 0.03, 0.04, -0.03], [-0.234, 0.1, 0.112, -0.022], [-0.17, 0.134, 0.15, -0.01], [-0.08, 0.122, 0.136, -0.014],
  [0.02, 0.146, 0.17, 0], [0.11, 0.164, 0.204, 0.008], [0.17, 0.148, 0.19, 0], [0.22, 0.1, 0.13, -0.02], [0.24, 0.04, 0.05, -0.03],
] as const;
/** The trunk in `color`; the back (`side` -1) and the belly (1) are narrower layers that just show through the coat (0). */
const trunk = (color: number, wide: number, deep: number, side: -1 | 0 | 1): FigureProfile => ({
  sides: 16, folds: 8, turn: FORWARD, at: [0, 0.325, 0],
  rings: TRUNK.map(([z, w, d, sag]): Ring => [z, w * wide, d * deep, color, sag + side * ((d * (1 - deep)) / 2 + 0.003), 0.05]),
});

export const WOLF_PARTS = {
  [AnimalPart.WolfBody]: [
    trunk(COLORS.coat, 1, 1, 0), trunk(COLORS.back, 0.74, 0.62, -1), trunk(COLORS.pale, 0.7, 0.66, 1),
    // Haunches and shoulders, sunk into the trunk above the legs.
    ...[-1, 1].flatMap((s): FigureProfile[] => [
      { sides: 12, at: [s * 0.044, 0, -0.166], rings: [
        [0.2, 0.044, 0.058, COLORS.coat], [0.25, 0.064, 0.1, COLORS.coat], [0.3, 0.07, 0.122, COLORS.coat], [0.35, 0.056, 0.09, COLORS.coat], [0.376, 0.024, 0.04, COLORS.coat],
      ] },
      { sides: 12, at: [s * 0.046, 0, 0.15], rings: [
        [0.2, 0.042, 0.052, COLORS.coat], [0.26, 0.062, 0.086, COLORS.coat], [0.32, 0.066, 0.1, COLORS.coat], [0.37, 0.044, 0.066, COLORS.coat],
      ] },
    ]),
    // The ruff, from the shoulders up to the skull.
    { sides: 20, folds: 10, turn: [0.95, 0, 0], at: [0, 0.34, 0.14], rings: [
      [-0.05, 0.05, 0.06, COLORS.coat], [-0.02, 0.146, 0.164, COLORS.coat, 0, 0.08], [0.05, 0.166, 0.176, COLORS.coat, 0, 0.12], [0.11, 0.136, 0.144, COLORS.coat, 0, 0.12],
      [0.15, 0.1, 0.1, COLORS.coat, 0, 0.06], [0.17, 0.03, 0.03, COLORS.coat],
    ] },
    { sides: 14, folds: 7, turn: [0.95, 0, 0], at: [0, 0.322, 0.153], rings: [
      [-0.01, 0.04, 0.05, COLORS.pale], [0.01, 0.112, 0.14, COLORS.pale, 0, 0.12], [0.07, 0.12, 0.142, COLORS.pale, 0, 0.12], [0.13, 0.08, 0.1, COLORS.pale], [0.14, 0.03, 0.03, COLORS.pale],
    ] },
  ],
  [AnimalPart.WolfHead]: [
    { sides: 14, turn: SNOUT, rings: [
      [-0.055, 0.04, 0.05, COLORS.coat], [-0.036, 0.096, 0.094, COLORS.coat], [0, 0.122, 0.11, COLORS.coat], [0.036, 0.104, 0.094, COLORS.coat, 0.002], [0.066, 0.062, 0.062, COLORS.back, 0.008],
      [0.12, 0.046, 0.044, COLORS.back, 0.012], [0.146, 0.04, 0.036, COLORS.nose, 0.01], [0.162, 0.016, 0.016, COLORS.nose, 0.008],
    ] },
    { sides: 12, turn: SNOUT, rings: [
      [-0.03, 0.05, 0.05, COLORS.pale, 0.02], [0, 0.112, 0.08, COLORS.pale, 0.02], [0.04, 0.09, 0.066, COLORS.pale, 0.02], [0.07, 0.054, 0.044, COLORS.pale, 0.022], [0.135, 0.036, 0.028, COLORS.pale, 0.022], [0.142, 0.016, 0.012, COLORS.pale, 0.022],
    ] },
    ...[-1, 1].flatMap((s) => [
      { sides: 6, turn: [-0.12, 0, -s * 0.2], at: [s * 0.036, 0.034, -0.016], rings: [
        [0, 0.044, 0.026, COLORS.back], [0.03, 0.04, 0.02, COLORS.back], [0.074, 0.004, 0.004, COLORS.back],
      ] } satisfies FigureProfile,
      piece(s * 0.031, 0.049, 0.014, 0.013, 0.013, 0.021, COLORS.eye),
    ]),
  ],
  // Down to the knee or the hock.
  [AnimalPart.WolfLeg]: [{ sides: 10, rings: [
    [-0.122, 0.028, 0.034, COLORS.leg], [-0.1, 0.034, 0.042, COLORS.leg], [-0.05, 0.046, 0.064, COLORS.coat], [-0.005, 0.058, 0.086, COLORS.coat], [0.03, 0.044, 0.064, COLORS.coat],
  ] }],
  [AnimalPart.WolfShin]: [
    { sides: 8, rings: [[-0.108, 0.03, 0.034, COLORS.leg], [-0.05, 0.026, 0.03, COLORS.leg], [-0.004, 0.034, 0.04, COLORS.leg], [0.012, 0.022, 0.026, COLORS.leg]] },
    { sides: 8, rings: [[-0.125, 0.044, 0.064, COLORS.paw, 0.012], [-0.112, 0.046, 0.062, COLORS.paw, 0.011], [-0.096, 0.03, 0.034, COLORS.paw, 0.002]] },
  ],
  [AnimalPart.WolfTail]: [{ sides: 14, folds: 7, turn: [-2.75, 0, 0], rings: [
    [-0.015, 0.036, 0.036, COLORS.coat], [0.03, 0.058, 0.058, COLORS.coat, 0, 0.08], [0.1, 0.084, 0.084, COLORS.coat, 0, 0.14], [0.17, 0.076, 0.076, COLORS.tip, 0, 0.14], [0.22, 0.036, 0.036, COLORS.tip, 0, 0.1], [0.244, 0.006, 0.006, COLORS.tip],
  ] }],
} as const;
