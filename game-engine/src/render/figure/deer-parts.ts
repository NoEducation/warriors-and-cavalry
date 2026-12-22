// A deer: a deep-chested body with haunches, a neck and a head that move apart, and legs in two halves.
import type { FigureProfile, Ring } from '../figure-profile';
import { AnimalPart } from './animal-part';
import { type PartPoint, piece, rod } from './part-piece';

const COLORS = Object.freeze({
  coat: 0x6c553c, back: 0x53402b, belly: 0xb99b76, rump: 0xd8c8ac, leg: 0x664b33, shank: 0x54402d,
  hoof: 0x231a14, nose: 0x1d1511, eye: 0x120c08, antler: 0xb59f78, tine: 0xd8c8a4,
});
/** Rings that run forward (+z) instead of up; a ring's `forward` value then lowers it. */
const FORWARD = [Math.PI / 2, 0, 0] as const;

/** The trunk from rump to chest: distance forward, width, depth and how far below the spine line it hangs. */
const TRUNK = [
  [-0.262, 0.05, 0.07, -0.03], [-0.245, 0.116, 0.14, -0.018], [-0.18, 0.156, 0.186, -0.006], [-0.09, 0.15, 0.168, -0.002],
  [0.02, 0.158, 0.184, 0.008], [0.12, 0.158, 0.214, 0.014], [0.19, 0.128, 0.192, 0.002], [0.24, 0.08, 0.12, -0.016], [0.256, 0.03, 0.05, -0.02],
] as const;
/** The trunk in `color`; the back (`side` -1) and the belly (1) are narrower layers that just show through the coat (0). */
const trunk = (color: number, wide: number, deep: number, side: -1 | 0 | 1): readonly Ring[] =>
  TRUNK.map(([z, w, d, sag]): Ring => [z, w * wide, d * deep, color, sag + side * ((d * (1 - deep)) / 2 + 0.003)]);

/** An antler: a beam that sweeps back, out and forward again, with tines. */
function antler(side: 1 | -1): FigureProfile[] {
  const at = (x: number, y: number, z: number): PartPoint => [side * x, y, z];
  const [root, bend, high, tip] = [at(0.018, 0.045, -0.02), at(0.05, 0.12, -0.06), at(0.098, 0.2, -0.045), at(0.088, 0.268, 0.005)];
  return [
    rod(root, bend, 0.009, 0.0075, COLORS.antler), rod(bend, high, 0.0075, 0.006, COLORS.antler), rod(high, tip, 0.006, 0.002, COLORS.tine),
    rod(at(0.028, 0.066, -0.032), at(0.044, 0.112, 0.03), 0.006, 0.002, COLORS.tine, 5),
    rod(bend, at(0.076, 0.176, 0.012), 0.006, 0.002, COLORS.tine, 5), rod(high, at(0.13, 0.252, -0.07), 0.005, 0.002, COLORS.tine, 5),
  ];
}

export const DEER_PARTS = {
  [AnimalPart.DeerBody]: [
    { sides: 16, turn: FORWARD, at: [0, 0.475, 0], rings: trunk(COLORS.coat, 1, 1, 0) },
    { sides: 14, turn: FORWARD, at: [0, 0.475, 0], rings: trunk(COLORS.back, 0.66, 0.62, -1) },
    { sides: 14, turn: FORWARD, at: [0, 0.475, 0], rings: trunk(COLORS.belly, 0.7, 0.7, 1) },
    { sides: 12, turn: FORWARD, at: [0, 0.495, -0.012], rings: [[-0.262, 0.05, 0.06, COLORS.rump], [-0.246, 0.106, 0.124, COLORS.rump], [-0.215, 0.12, 0.14, COLORS.rump]] },
    // Haunches and shoulders, sunk into the trunk above the legs.
    ...[-1, 1].flatMap((s): FigureProfile[] => [
      { sides: 12, at: [s * 0.046, 0, -0.186], rings: [
        [0.335, 0.05, 0.066, COLORS.coat], [0.39, 0.076, 0.112, COLORS.coat, 0.002], [0.445, 0.084, 0.134, COLORS.coat], [0.5, 0.074, 0.11, COLORS.coat, -0.006], [0.54, 0.036, 0.05, COLORS.coat, -0.01],
      ] },
      { sides: 12, at: [s * 0.045, 0, 0.158], rings: [
        [0.335, 0.046, 0.056, COLORS.coat], [0.4, 0.068, 0.088, COLORS.coat], [0.46, 0.068, 0.1, COLORS.coat, -0.006], [0.52, 0.04, 0.06, COLORS.coat, -0.014],
      ] },
    ]),
  ],
  // From the shoulders up and forward to the poll. Its foot is a ball round the joint, so it stays inside the shoulders
  // however far the neck dips.
  [AnimalPart.DeerNeck]: [
    { sides: 14, turn: [0.42, 0, 0], rings: [
      [-0.052, 0.004, 0.004, COLORS.coat], [-0.042, 0.052, 0.058, COLORS.coat], [-0.022, 0.082, 0.092, COLORS.coat], [0.01, 0.09, 0.106, COLORS.coat], [0.06, 0.076, 0.106, COLORS.coat], [0.15, 0.06, 0.08, COLORS.coat],
      [0.225, 0.056, 0.068, COLORS.coat], [0.25, 0.03, 0.04, COLORS.coat],
    ] },
    { sides: 10, turn: [0.42, 0, 0], at: [0, -0.004, 0.013], rings: [[0.015, 0.004, 0.004, COLORS.belly], [0.022, 0.052, 0.096, COLORS.belly], [0.07, 0.05, 0.088, COLORS.belly], [0.17, 0.042, 0.064, COLORS.belly], [0.22, 0.03, 0.05, COLORS.belly]] },
  ],
  [AnimalPart.DeerHead]: [
    { sides: 14, turn: [Math.PI / 2 + 0.38, 0, 0], at: [0, 0.014, 0], rings: [
      [-0.045, 0.03, 0.036, COLORS.coat], [-0.032, 0.062, 0.068, COLORS.coat], [0.005, 0.08, 0.086, COLORS.coat, 0.002], [0.042, 0.07, 0.076, COLORS.coat, 0.004],
      [0.085, 0.046, 0.052, COLORS.back, 0.008], [0.13, 0.038, 0.042, COLORS.back, 0.01], [0.15, 0.034, 0.034, COLORS.nose, 0.009], [0.158, 0.016, 0.016, COLORS.nose, 0.009],
    ] },
    { sides: 10, turn: [Math.PI / 2 + 0.38, 0, 0], at: [0, 0.004, -0.003], rings: [[0.0, 0.05, 0.06, COLORS.belly, 0.016], [0.06, 0.044, 0.046, COLORS.belly, 0.017], [0.138, 0.03, 0.03, COLORS.belly, 0.017]] },
    ...[-1, 1].flatMap((s) => [
      { sides: 8, turn: [0.15, 0, -s * 1.02], at: [s * 0.028, 0.036, -0.022], rings: [
        [0, 0.014, 0.018, COLORS.coat], [0.035, 0.016, 0.042, COLORS.coat], [0.07, 0.012, 0.032, COLORS.back], [0.098, 0.003, 0.005, COLORS.back],
      ] } satisfies FigureProfile,
      piece(s * 0.0345, 0.034, 0.012, 0.017, 0.006, 0.021, COLORS.eye),
    ]),
  ],
  [AnimalPart.Antlers]: [...antler(1), ...antler(-1)],
  // Down to the knee or the hock.
  [AnimalPart.DeerLeg]: [{ sides: 10, rings: [
    [-0.196, 0.03, 0.036, COLORS.leg], [-0.17, 0.038, 0.044, COLORS.leg], [-0.1, 0.044, 0.056, COLORS.leg], [-0.03, 0.062, 0.084, COLORS.coat], [0.03, 0.05, 0.07, COLORS.coat],
  ] }],
  [AnimalPart.DeerShin]: [
    { sides: 8, rings: [
      [-0.172, 0.03, 0.036, COLORS.shank, 0.004], [-0.15, 0.026, 0.03, COLORS.shank], [-0.05, 0.026, 0.032, COLORS.shank], [-0.01, 0.036, 0.042, COLORS.leg], [0.014, 0.024, 0.028, COLORS.leg],
    ] },
    { sides: 8, rings: [[-0.19, 0.04, 0.054, COLORS.hoof, 0.01], [-0.168, 0.031, 0.037, COLORS.hoof, 0.004]] },
  ],
  [AnimalPart.DeerTail]: [{ sides: 8, turn: [-2.75, 0, 0], rings: [
    [-0.01, 0.03, 0.02, COLORS.coat], [0.03, 0.04, 0.026, COLORS.coat], [0.034, 0.042, 0.028, COLORS.rump], [0.085, 0.02, 0.014, COLORS.rump],
  ] }],
} as const;
