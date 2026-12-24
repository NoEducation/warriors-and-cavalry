// The mounted knight's horse without its head and tack: a bay warhorse with black points and white feathered feet. Parts
// are in the horse's own space (feet at y = 0, facing +z), those that move with their joint at the origin.
import type { FigureProfile, Ring } from '../figure-profile';
import { HORSE_CLOTH, HORSE_TACK } from './horse-tack-parts';
import { HORSE_COAT as COAT } from './horse-coat';
import { rod } from './part-piece';
import { PeasantPart } from './peasant-part';

const FORWARD = [Math.PI / 2, 0, 0] as const;

/**
 * Where the legs, the neck and the tail join the body, the knee and the hock below the hip (the hock also behind it),
 * and how high the rider's hips sit.
 */
export const HORSE_JOINTS = Object.freeze({
  hipY: 0.44, hipSide: 0.07, frontZ: 0.2, hindZ: -0.225, kneeY: -0.21, hockZ: -0.055,
  neck: Object.freeze([0, 0.62, 0.24]) as readonly [number, number, number],
  tail: Object.freeze([0, 0.615, -0.35]) as readonly [number, number, number],
  saddle: 0.7,
});

/** The trunk from rump to chest: distance forward, width, depth and how far below the spine line it hangs. */
const TRUNK = [
  [-0.375, 0.06, 0.08, -0.035], [-0.355, 0.15, 0.17, -0.022], [-0.29, 0.222, 0.246, -0.01], [-0.19, 0.24, 0.264, -0.004], [-0.08, 0.224, 0.232, 0],
  [0.04, 0.234, 0.262, 0.012], [0.15, 0.226, 0.292, 0.012], [0.24, 0.2, 0.276, 0], [0.305, 0.15, 0.2, -0.012], [0.338, 0.06, 0.09, -0.02],
] as const;

export const HORSE_PARTS = {
  [PeasantPart.HorseBody]: [
    { sides: 16, turn: FORWARD, at: [0, 0.54, 0], rings: TRUNK.map(([z, w, d, sag]): Ring => [z, w, d, COAT.body, sag]) },
    // The two muscles of the chest.
    ...[-1, 1].map((s): FigureProfile => ({ sides: 8, turn: FORWARD, at: [s * 0.046, 0.51, 0.25], rings: [[0, 0.11, 0.16, COAT.body], [0.06, 0.1, 0.14, COAT.body], [0.088, 0.04, 0.06, COAT.body]] })),
  ],
  [PeasantPart.HorseCloth]: HORSE_CLOTH,
  [PeasantPart.HorseTack]: HORSE_TACK,
  // A front leg down to the knee.
  [PeasantPart.HorseLeg]: [{ sides: 10, rings: [
    [-0.222, 0.046, 0.054, COAT.dark], [-0.2, 0.06, 0.068, COAT.dark, 0.004], [-0.17, 0.05, 0.058, COAT.dark], [-0.1, 0.066, 0.086, COAT.body],
    [-0.02, 0.084, 0.13, COAT.body], [0.06, 0.07, 0.12, COAT.body], [0.1, 0.03, 0.05, COAT.body],
  ] }],
  // A hind leg down to the hock: a heavy thigh over a gaskin that slants back.
  [PeasantPart.HorseThigh]: [{ sides: 12, rings: [
    [-0.222, 0.044, 0.056, COAT.dark, -0.056], [-0.2, 0.052, 0.078, COAT.dark, -0.062], [-0.165, 0.046, 0.06, COAT.dark, -0.042], [-0.1, 0.074, 0.112, COAT.body, 0],
    [-0.03, 0.1, 0.17, COAT.body, 0.018], [0.05, 0.104, 0.19, COAT.body, 0.002], [0.11, 0.05, 0.1, COAT.body, -0.01],
  ] }],
  // Any leg below the knee or hock: a black cannon, a white fetlock with long hair, and a hoof set forward.
  [PeasantPart.HorseShin]: [
    { sides: 8, rings: [
      [-0.19, 0.036, 0.042, COAT.sock, 0.01], [-0.165, 0.046, 0.052, COAT.sock], [-0.13, 0.035, 0.043, COAT.sock], [-0.105, 0.034, 0.043, COAT.dark],
      [-0.04, 0.038, 0.047, COAT.dark], [0, 0.054, 0.062, COAT.dark], [0.022, 0.03, 0.036, COAT.dark],
    ] },
    { sides: 16, folds: 8, rings: [[-0.212, 0.074, 0.088, COAT.sock, 0, 0.3], [-0.18, 0.062, 0.072, COAT.sock, -0.002, 0.16], [-0.146, 0.036, 0.044, COAT.sock]] },
    { sides: 10, rings: [[-0.23, 0.07, 0.088, COAT.hoof, 0.018], [-0.19, 0.05, 0.058, COAT.hoof, 0.012]] },
  ],
  // A long tail that arches off the rump and falls in locks.
  [PeasantPart.HorseTail]: [
    { sides: 10, rings: [
      [-0.43, 0.008, 0.012, COAT.mane, -0.1], [-0.36, 0.044, 0.05, COAT.mane, -0.122], [-0.25, 0.07, 0.076, COAT.mane, -0.13], [-0.13, 0.066, 0.066, COAT.mane, -0.115, 0, 0.12],
      [-0.05, 0.054, 0.052, COAT.mane, -0.085, 0, 0.5], [-0.012, 0.046, 0.044, COAT.mane, -0.045, 0, 1.1], [0, 0.036, 0.036, COAT.mane, 0.02, 0, 1.4],
    ] },
    ...[[-0.026, -0.4, -0.09], [0.028, -0.37, -0.1], [0.012, -0.41, -0.15], [-0.014, -0.35, -0.165]].map(([x, y, z], i) =>
      rod([0.8 * x, -0.12, -0.125], [1.4 * x, y, z], 0.022, 0.004, i % 2 ? COAT.maneLight : COAT.mane, 6)),
  ],
} as const;
