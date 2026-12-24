// The mounted knight's horse, its cloth, the rider's legs and the lance. Horse parts are in the horse's own space (feet
// at y = 0, facing +z; neck and legs with their joint at the origin), the rider's legs in torso space, the lance in arm space.
import type { FigureProfile, Ring } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { PEASANT_JOINTS } from './figure-joints';
import { piece, rod } from './part-piece';
import { PeasantPart } from './peasant-part';

const HAND = PEASANT_JOINTS.hand;
const FORWARD = [Math.PI / 2, 0, 0] as const;
const COAT = Object.freeze({ body: 0x4e3524, dark: 0x3a271a, mane: 0x1e1510, hoof: 0x1a1410, sock: 0xb8a88c });

/** Where the horse's legs and neck join its body, the knee below the hip, and how high the rider's hips sit. */
export const HORSE_JOINTS = Object.freeze({
  hipY: 0.44, hipSide: 0.068, frontZ: 0.2, hindZ: -0.22, kneeY: -0.21,
  neck: Object.freeze([0, 0.62, 0.24]) as readonly [number, number, number],
  saddle: 0.68,
});

/** The trunk from rump to chest: distance forward, width, depth and how far below the spine line it hangs. */
const TRUNK = [
  [-0.36, 0.08, 0.1, -0.03], [-0.335, 0.18, 0.2, -0.01], [-0.25, 0.228, 0.26, 0], [-0.1, 0.22, 0.246, 0.01],
  [0.08, 0.224, 0.27, 0.012], [0.2, 0.206, 0.276, 0], [0.285, 0.15, 0.2, -0.02], [0.31, 0.06, 0.09, -0.03],
] as const;

export const HORSE_PARTS = {
  [PeasantPart.HorseBody]: [
    { sides: 16, turn: FORWARD, at: [0, 0.54, 0], rings: TRUNK.map(([z, w, d, sag]): Ring => [z, w, d, COAT.body, sag]) },
    // The saddle with its high bow and back, and the tail.
    { sides: 12, at: [0, 0, 0], rings: [[0.64, 0.24, 0.26, COLORS.belt], [0.675, 0.2, 0.24, COLORS.quiver], [0.69, 0.1, 0.16, COLORS.quiver]] },
    piece(0, 0.125, 0.15, 0.03, 0.66, 0.75, COLORS.quiver, 0.7), piece(0, -0.13, 0.19, 0.03, 0.66, 0.77, COLORS.quiver, 0.75),
    rod([0, 0.62, -0.33], [0, 0.55, -0.42], 0.03, 0.036, COAT.mane, 8), rod([0, 0.56, -0.41], [0, 0.24, -0.45], 0.04, 0.01, COAT.mane, 8),
  ],
  // A long cloth in the owner's colour from chest to rump, hanging in folds.
  [PeasantPart.HorseCloth]: [
    { sides: 32, folds: 14, rings: [
      [0.27, 0.32, 0.77, COLORS.lining, -0.02, 0.04], [0.25, 0.345, 0.82, COLORS.guard, -0.02, 0.06], [0.275, 0.343, 0.815, WHITE, -0.02, 0.06],
      [0.42, 0.325, 0.79, WHITE, -0.02, 0.03], [0.56, 0.31, 0.785, WHITE, -0.02], [0.645, 0.262, 0.75, WHITE, -0.02], [0.69, 0.15, 0.56, WHITE, -0.03],
    ] },
  ],
  // Neck and head in one, with a steel face plate, ears, a mane and a bridle.
  [PeasantPart.HorseNeck]: [
    { sides: 14, turn: [0.62, 0, 0], rings: [
      [-0.09, 0.1, 0.12, COAT.body], [-0.03, 0.15, 0.21, COAT.body], [0.08, 0.12, 0.18, COAT.body], [0.2, 0.094, 0.136, COAT.body], [0.3, 0.086, 0.11, COAT.body], [0.34, 0.04, 0.05, COAT.body],
    ] },
    { sides: 12, turn: [Math.PI / 2 + 0.75, 0, 0], at: [0, 0.27, 0.17], rings: [
      [-0.06, 0.05, 0.06, COAT.body], [-0.03, 0.098, 0.112, COAT.body], [0.03, 0.1, 0.12, COAT.body], [0.12, 0.072, 0.086, COAT.dark], [0.21, 0.064, 0.07, COAT.dark], [0.25, 0.05, 0.05, COAT.mane], [0.262, 0.02, 0.02, COAT.mane],
    ] },
    { sides: 8, turn: [Math.PI / 2 + 0.75, 0, 0], at: [0, 0.29, 0.187], rings: [[-0.03, 0.04, 0.05, COLORS.plate], [0, 0.076, 0.09, COLORS.plate], [0.13, 0.046, 0.056, COLORS.plate], [0.16, 0.01, 0.02, COLORS.plate]] },
    ...[-1, 1].flatMap((s): FigureProfile[] => [
      rod([s * 0.03, 0.3, 0.13], [s * 0.04, 0.385, 0.12], 0.018, 0.004, COAT.body, 6),
      rod([s * 0.036, 0.17, 0.3], [s * 0.09, 0.1, -0.02], 0.006, 0.006, COLORS.belt, 4),
    ]),
    ...[0, 1, 2, 3, 4].map((i) => rod([0, 0.09 + 0.055 * i, -0.055 + 0.036 * i], [0.03, 0.02 + 0.055 * i, -0.1 + 0.036 * i], 0.03, 0.012, COAT.mane, 6)),
  ],
  [PeasantPart.HorseLeg]: [{ sides: 10, rings: [
    [-0.215, 0.046, 0.054, COAT.dark], [-0.19, 0.056, 0.064, COAT.dark], [-0.1, 0.07, 0.088, COAT.body], [-0.02, 0.092, 0.13, COAT.body], [0.05, 0.07, 0.1, COAT.body],
  ] }],
  [PeasantPart.HorseShin]: [
    { sides: 8, rings: [[-0.19, 0.05, 0.056, COAT.sock, 0.004], [-0.13, 0.036, 0.044, COAT.sock], [-0.05, 0.036, 0.046, COAT.dark], [0, 0.052, 0.058, COAT.dark], [0.02, 0.03, 0.036, COAT.dark]] },
    { sides: 8, rings: [[-0.23, 0.07, 0.084, COAT.hoof, 0.01], [-0.185, 0.052, 0.06, COAT.hoof, 0.004]] },
  ],
  // The rider's legs in mail and plate, astride and forward, in stirrups.
  [PeasantPart.RiderLegs]: [-1, 1].flatMap((s) => [
    rod([s * 0.05, 0.0, 0.0], [s * 0.15, -0.07, 0.15], 0.058, 0.046, COLORS.mail, 10),
    rod([s * 0.15, -0.055, 0.15], [s * 0.152, -0.085, 0.165], 0.05, 0.046, COLORS.plate, 8),
    rod([s * 0.152, -0.08, 0.155], [s * 0.168, -0.27, 0.11], 0.045, 0.032, COLORS.plateDark, 10),
    piece(s * 0.17, 0.15, 0.06, 0.14, -0.315, -0.27, COLORS.plate, 0.8),
    piece(s * 0.17, 0.14, 0.08, 0.05, -0.326, -0.315, COLORS.guard),
  ]),
  // A long lance with a flared guard and a bright head.
  [PeasantPart.Lance]: [
    rod([0, HAND, -0.3], [0, HAND, -0.02], 0.02, 0.016, COLORS.handle, 8),
    rod([0, HAND, 0.05], [0, HAND, 0.11], 0.052, 0.02, COLORS.plate, 10),
    rod([0, HAND, -0.02], [0, HAND, 0.95], 0.019, 0.011, 0xc9b48a, 8),
    { sides: 4, turn: FORWARD, at: [0, HAND, 0.94], rings: [[0, 0.028, 0.028, COLORS.blade], [0.03, 0.044, 0.03, COLORS.blade], [0.13, 0.003, 0.003, COLORS.blade]] },
  ],
} as const;
