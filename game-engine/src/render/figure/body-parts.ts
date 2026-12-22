// The body every human figure shares: limbs in two halves that bend, a coat with a belt and a skirt, and the head.
import { FIGURE_COLORS as COLORS, SKIN, WHITE } from './figure-colors';
import { PEASANT_JOINTS } from './figure-joints';
import { piece, rod } from './part-piece';
import { PeasantPart } from './peasant-part';

/** The ground below the knee of a straight leg. */
const SOLE = -(PEASANT_JOINTS.hip + PEASANT_JOINTS.knee);

export const BODY_PARTS = {
  // The thigh, from the hip to the knee.
  [PeasantPart.Leg]: [{ sides: 10, rings: [
    [-0.208, 0.058, 0.066, COLORS.hose, 0.004], [-0.18, 0.074, 0.084, COLORS.hose, 0.005],
    [-0.09, 0.09, 0.102, COLORS.hose, 0.002], [-0.02, 0.102, 0.116, COLORS.hose], [0.025, 0.07, 0.08, COLORS.hose],
  ] }],
  // The lower leg from the knee down, in a turned-down boot.
  [PeasantPart.Shin]: [
    { sides: 10, rings: [
      [-0.185, 0.05, 0.062, COLORS.boot, -0.002], [-0.15, 0.052, 0.062, COLORS.boot, -0.004],
      [-0.085, 0.074, 0.086, COLORS.boot, -0.009], [-0.062, 0.076, 0.088, COLORS.cuff, -0.007],
      [-0.058, 0.09, 0.1, COLORS.cuff, -0.006], [-0.03, 0.092, 0.102, COLORS.cuff, -0.004],
      [-0.027, 0.066, 0.076, COLORS.hose, -0.002], [0, 0.072, 0.082, COLORS.hose, 0.005], [0.018, 0.05, 0.056, COLORS.hose, 0.003],
    ] },
    { sides: 10, turn: [Math.PI / 2, 0, 0], at: [0, SOLE + 0.03, 0], rings: [
      [-0.04, 0.036, 0.042, COLORS.boot, 0.009], [-0.024, 0.056, 0.064, COLORS.boot, -0.002],
      [0.03, 0.058, 0.056, COLORS.boot, 0.002], [0.066, 0.064, 0.04, COLORS.boot, 0.01],
      [0.096, 0.046, 0.028, COLORS.boot, 0.016], [0.106, 0.02, 0.016, COLORS.boot, 0.02],
    ] },
    piece(0, 0.03, 0.06, 0.13, SOLE, SOLE + 0.008, COLORS.sole),
  ],
  // The upper arm in the coat's colour, from the shoulder to the elbow.
  [PeasantPart.Arm]: [{ sides: 10, rings: [
    [-0.172, 0.05, 0.054, WHITE], [-0.15, 0.066, 0.07, WHITE], [-0.08, 0.072, 0.08, WHITE],
    [-0.03, 0.088, 0.1, WHITE], [0.002, 0.082, 0.094, WHITE, -0.002], [0.026, 0.044, 0.054, WHITE, -0.003],
  ] }],
  // The forearm in a shirt sleeve and a leather bracer, with the hand closed as if round a grip.
  [PeasantPart.Forearm]: [
    { sides: 10, rings: [
      [-0.118, 0.046, 0.05, COLORS.belt], [-0.07, 0.056, 0.06, COLORS.belt], [-0.066, 0.062, 0.066, COLORS.sleeve],
      [0, 0.064, 0.068, COLORS.sleeve], [0.014, 0.046, 0.05, COLORS.sleeve],
    ] },
    { sides: 8, rings: [
      [-0.187, 0.03, 0.036, SKIN, 0.008], [-0.176, 0.042, 0.054, SKIN, 0.007], [-0.15, 0.045, 0.058, SKIN, 0.005],
      [-0.13, 0.036, 0.042, SKIN], [-0.115, 0.034, 0.038, SKIN],
    ] },
    ...[-1, 1].map((side) => rod([side * 0.012, -0.135, 0.024], [side * 0.006, -0.17, 0.036], 0.009, 0.007, SKIN, 5)),
  ],
  // The coat: a skirt in folds, a belt with a buckle and a pouch, a chest and a laced collar.
  [PeasantPart.Torso]: [
    { sides: 24, folds: 8, rings: [
      [-0.112, 0.215, 0.175, COLORS.lining, 0, 0.1], [-0.13, 0.268, 0.23, WHITE, 0, 0.14],
      [-0.06, 0.232, 0.194, WHITE, 0, 0.08], [0.012, 0.194, 0.154, WHITE],
    ] },
    { sides: 16, rings: [
      [0.004, 0.198, 0.16, COLORS.belt], [0.036, 0.198, 0.16, COLORS.belt], [0.037, 0.188, 0.15, WHITE],
      [0.1, 0.212, 0.168, WHITE, 0.003], [0.17, 0.236, 0.182, WHITE, 0.006], [0.215, 0.236, 0.166, WHITE, 0.003],
      [0.252, 0.186, 0.13, WHITE, -0.002], [0.272, 0.108, 0.1, WHITE, -0.002], [0.3, 0.084, 0.088, WHITE, 0.002],
    ] },
    piece(0, 0.081, 0.034, 0.008, 0.005, 0.035, COLORS.buckle),
    piece(0, 0.09, 0.006, 0.006, 0.12, 0.2, COLORS.lining),
    { sides: 8, at: [-0.088, -0.012, 0.04], rings: [
      [-0.045, 0.03, 0.036, COLORS.leather], [-0.03, 0.044, 0.056, COLORS.leather], [0.008, 0.036, 0.046, COLORS.strap], [0.018, 0.02, 0.03, COLORS.strap],
    ] },
  ],
  [PeasantPart.Head]: [
    { sides: 10, rings: [[-0.02, 0.066, 0.07, SKIN], [0.05, 0.056, 0.06, SKIN]] },
    { sides: 14, rings: [
      [0.02, 0.034, 0.034, SKIN, 0.038], [0.028, 0.056, 0.064, SKIN, 0.028], [0.046, 0.082, 0.096, SKIN, 0.018],
      [0.07, 0.1, 0.12, SKIN, 0.01], [0.095, 0.108, 0.13, SKIN, 0.005], [0.122, 0.106, 0.13, SKIN], [0.146, 0.08, 0.1, SKIN, -0.004],
    ] },
    { sides: 14, rings: [
      [0.035, 0.08, 0.05, COLORS.hair, -0.032], [0.06, 0.112, 0.09, COLORS.hair, -0.026], [0.095, 0.122, 0.118, COLORS.hair, -0.014],
      [0.124, 0.122, 0.142, COLORS.hair, -0.002], [0.148, 0.094, 0.112, COLORS.hair, -0.005], [0.162, 0.04, 0.05, COLORS.hair, -0.008],
    ] },
    { sides: 6, rings: [[0.06, 0.02, 0.018, SKIN, 0.074], [0.066, 0.024, 0.026, SKIN, 0.074], [0.092, 0.012, 0.014, SKIN, 0.068]] },
    piece(0, 0.066, 0.028, 0.008, 0.046, 0.051, COLORS.lips),
    ...[-0.024, 0.024].flatMap((x) => [
      piece(x, 0.0655, 0.017, 0.008, 0.084, 0.092, COLORS.eyes), piece(x, 0.066, 0.026, 0.01, 0.0965, 0.101, COLORS.brow),
    ]),
  ],
} as const;
