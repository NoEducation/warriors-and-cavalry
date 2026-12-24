// The warhorse's neck with its mane, its head with bridle and steel face plate, and the plume between its ears. All
// have the neck's root at the origin and face +z.
import type { FigureProfile, Ring } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { HORSE_COAT as COAT } from './horse-coat';
import { type PartPoint, type PartShape, rod } from './part-piece';
import { PeasantPart } from './peasant-part';

/** The head hangs from the poll, its length pointing forward and down by `HEAD_TURN` from upright. */
const POLL = [0, 0.325, 0.2] as const;
const HEAD_TURN = Math.PI / 2 + 0.82;

/** A point of the head: `along` from the poll to the nose, `under` towards the jaw (negative: the face). */
function onHead(x: number, along: number, under: number): PartPoint {
  const [sin, cos] = [Math.sin(HEAD_TURN), Math.cos(HEAD_TURN)];
  return [x, POLL[1] + along * cos - under * sin, POLL[2] + along * sin + under * cos];
}

/** A strap round the head at `along`. */
const strap = (along: number, width: number, depth: number, under: number): FigureProfile => ({ sides: 12, turn: [HEAD_TURN, 0, 0], at: POLL, rings: [
  [along - 0.006, width, depth, COLORS.belt, under], [along + 0.006, width, depth, COLORS.belt, under],
] });

/** The crest of the neck from the withers to the poll: height and distance forward. */
const CREST = [[0.045, -0.085], [0.09, -0.052], [0.135, -0.02], [0.18, 0.008], [0.225, 0.034], [0.27, 0.066], [0.31, 0.104], [0.338, 0.146]] as const;

/** The bare head with its bridle, eyes, nostrils, ears and forelock. */
const HEAD: PartShape = [
  // A broad brow and round cheeks, a lean nose, and a soft dark muzzle.
  { sides: 12, turn: [HEAD_TURN, 0, 0], at: POLL, rings: [
    [-0.045, 0.05, 0.06, COAT.body, 0], [-0.025, 0.088, 0.112, COAT.body, 0.012], [0.025, 0.106, 0.148, COAT.body, 0.022], [0.075, 0.104, 0.15, COAT.body, 0.02], [0.125, 0.08, 0.112, COAT.body, 0.004],
    [0.18, 0.064, 0.086, COAT.body, -0.004], [0.225, 0.062, 0.08, COAT.muzzle, -0.002], [0.262, 0.07, 0.082, COAT.muzzle, 0.002], [0.286, 0.056, 0.062, COAT.muzzle, 0.004], [0.298, 0.02, 0.024, COAT.muzzle, 0.004],
  ] },
  // Bridle: nose and cheek straps, bit rings and reins.
  strap(0.19, 0.074, 0.094, -0.004),
  rod(onHead(0, 0.2, 0.04), onHead(0, 0.262, 0.046), 0.022, 0.018, COAT.muzzle, 6),
  ...[-1, 1].flatMap((s): FigureProfile[] => [
    rod(onHead(s * 0.05, -0.02, 0), onHead(s * 0.041, 0.19, 0.012), 0.006, 0.006, COLORS.belt, 5),
    rod(onHead(s * 0.034, 0.222, 0.02), onHead(s * 0.045, 0.222, 0.02), 0.016, 0.016, COLORS.guard, 7),
    rod(onHead(s * 0.042, 0.225, 0.024), [s * 0.085, 0.15, 0.09], 0.005, 0.005, COLORS.belt, 4),
    rod([s * 0.085, 0.15, 0.09], [s * 0.075, 0.15, -0.09], 0.005, 0.005, COLORS.belt, 4),
    // Eyes with a glint, nostrils, and pricked ears dark inside.
    rod(onHead(s * 0.042, 0.062, -0.022), onHead(s * 0.054, 0.062, -0.024), 0.014, 0.009, COAT.eye, 8),
    rod(onHead(s * 0.054, 0.058, -0.028), onHead(s * 0.056, 0.058, -0.029), 0.003, 0.002, COAT.white, 4),
    rod(onHead(s * 0.022, 0.262, -0.026), onHead(s * 0.032, 0.266, -0.03), 0.011, 0.007, COAT.eye, 6),
    { sides: 8, turn: [0.12, 0, -s * 0.2], at: [s * 0.032, 0.335, 0.165], rings: [[-0.01, 0.032, 0.026, COAT.body], [0.03, 0.038, 0.026, COAT.body], [0.07, 0.022, 0.016, COAT.dark], [0.094, 0.003, 0.003, COAT.dark]] },
    { sides: 6, turn: [0.12, 0, -s * 0.2], at: [s * 0.032, 0.335, 0.175], rings: [[0.004, 0.012, 0.016, COAT.dark], [0.034, 0.022, 0.014, COAT.dark], [0.066, 0.004, 0.004, COAT.dark]] },
  ]),
  // The forelock.
  rod([0, 0.352, 0.18], onHead(-0.012, 0.05, -0.066), 0.02, 0.005, COAT.mane, 6),
];

export const HORSE_HEAD_PARTS = {
  [PeasantPart.HorseNeck]: [
    // An arched neck, deep where it leaves the shoulders.
    { sides: 14, rings: [
      [-0.12, 0.1, 0.2, COAT.body, -0.03, 0, 1], [-0.05, 0.166, 0.276, COAT.body, -0.004, 0, 0.82], [0.04, 0.142, 0.236, COAT.body, 0.032, 0, 0.62], [0.13, 0.114, 0.19, COAT.body, 0.068, 0, 0.5],
      [0.21, 0.098, 0.158, COAT.body, 0.104, 0, 0.5], [0.275, 0.09, 0.136, COAT.body, 0.142, 0, 0.72], [0.318, 0.07, 0.1, COAT.body, 0.18, 0, 1.1],
    ] },
    // The mane: a thick ridge along the crest, long overlapping locks to the right and shorter ones to the left.
    { sides: 8, rings: CREST.map(([y, z], i): Ring => [y + 0.004, 0.036, 0.05, COAT.mane, z + 0.004, 0, 0.5 + 0.06 * i]) },
    ...CREST.flatMap(([y, z], i): FigureProfile[] => [
      rod([0.004, y + 0.012, z + 0.004], [-0.066 + 0.002 * i, y - 0.092 + 0.012 * (i % 3), z - 0.014 + 0.012 * (i % 2)], 0.036, 0.01, i % 3 === 1 ? COAT.maneLight : COAT.mane, 6),
      rod([-0.004, y + 0.012, z - 0.004], [0.06 - 0.002 * i, y - 0.07 - 0.014 * (i % 2), z - 0.014], 0.035, 0.009, i % 3 === 2 ? COAT.maneLight : COAT.mane, 6),
    ]),
  ],
  [PeasantPart.HorseHead]: [
    ...HEAD,
    // The steel plate over the face, with a brass boss on the brow.
    { sides: 10, turn: [HEAD_TURN, 0, 0], at: POLL, rings: [
      [-0.02, 0.05, 0.03, COLORS.plate, -0.034], [0.01, 0.084, 0.05, COLORS.plate, -0.036], [0.07, 0.076, 0.05, COLORS.plate, -0.036], [0.13, 0.054, 0.044, COLORS.plate, -0.034], [0.2, 0.044, 0.036, COLORS.guard, -0.031], [0.21, 0.03, 0.024, COLORS.guard, -0.031],
    ] },
    rod(onHead(0, 0.045, -0.05), onHead(0, 0.045, -0.068), 0.015, 0.008, COLORS.guard, 8),
  ],
  // A light horse's head: no steel, a brow band and a white blaze down the face.
  [PeasantPart.LightHorseHead]: [
    ...HEAD,
    strap(0.012, 0.102, 0.142, 0.018),
    { sides: 8, turn: [HEAD_TURN, 0, 0], at: POLL, rings: [
      [0.045, 0.004, 0.01, COAT.white, -0.046], [0.065, 0.036, 0.026, COAT.white, -0.044], [0.12, 0.026, 0.022, COAT.white, -0.042], [0.19, 0.026, 0.02, COAT.white, -0.038], [0.225, 0.008, 0.01, COAT.white, -0.036],
    ] },
  ],
  // A plume in the owner's colour between the ears.
  [PeasantPart.HorsePlume]: [
    rod([0, 0.335, 0.165], [0, 0.375, 0.165], 0.014, 0.01, COLORS.guard, 8),
    ...[[0, 0.15, -0.012, 0.05], [0.3, 0.125, -0.012, 0.2], [-0.3, 0.125, -0.012, 0.2], [0, 0.12, 0, -0.2], [0, 0.135, -0.018, 0.38], [0.2, 0.115, -0.02, 0.6], [-0.2, 0.115, -0.02, 0.6]].map(([roll, long, z, back]): FigureProfile => ({
      sides: 8, turn: [-back, 0, roll], at: [0, 0.368, 0.165], rings: [
        [0, 0.016, 0.016, WHITE], [0.4 * long, 0.042, 0.04, WHITE, z], [0.75 * long, 0.044, 0.042, WHITE, 2 * z], [long, 0.008, 0.008, WHITE, 3 * z],
      ] })),
  ],
} as const;
