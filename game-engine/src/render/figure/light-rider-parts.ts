// What only light cavalry wears and rides with: booted legs astride and a cape (in torso space), and its horse's blanket
// and plain saddle (in the horse's own space).
import type { ClothDrape } from '../cloth-drape';
import type { FigureProfile } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { HORSE_SADDLE } from './horse-tack-parts';
import { piece, rod } from './part-piece';
import { PeasantPart } from './peasant-part';

const FORWARD = [Math.PI / 2, 0, 0] as const;
/** The blanket under the saddle, reaching back over the rump. */
const BLANKET: ClothDrape = {
  strips: 14, point: 0.03, fold: 0.03, color: WHITE, trim: null, border: 0.018, lining: COLORS.lining,
  stations: [[-0.3, 0.124, 0.68, 0.545], [-0.2, 0.131, 0.688, 0.5], [-0.08, 0.124, 0.68, 0.47], [0.04, 0.127, 0.69, 0.47], [0.14, 0.127, 0.69, 0.5]],
};

export const LIGHT_RIDER_PARTS = {
  // Woollen hose, high boots with a turned cuff and a spur, and stirrups on their straps.
  [PeasantPart.LightRiderLegs]: [-1, 1].flatMap((s) => [
    rod([s * 0.05, 0, 0], [s * 0.15, -0.066, 0.13], 0.058, 0.046, COLORS.hose, 10),
    rod([s * 0.15, -0.06, 0.128], [s * 0.16, -0.15, 0.12], 0.046, 0.042, COLORS.hose, 10),
    rod([s * 0.16, -0.12, 0.121], [s * 0.162, -0.155, 0.118], 0.052, 0.048, COLORS.cuff, 10),
    rod([s * 0.162, -0.15, 0.118], [s * 0.17, -0.285, 0.1], 0.045, 0.032, COLORS.boot, 10),
    { sides: 10, turn: FORWARD, at: [s * 0.171, -0.292, 0.1], rings: [
      [-0.04, 0.04, 0.042, COLORS.boot], [0, 0.06, 0.054, COLORS.boot], [0.06, 0.058, 0.042, COLORS.boot], [0.11, 0.042, 0.03, COLORS.boot], [0.128, 0.012, 0.012, COLORS.boot],
    ] } satisfies FigureProfile,
    rod([s * 0.171, -0.27, 0.062], [s * 0.171, -0.262, 0.016], 0.006, 0.004, COLORS.iron, 5),
    piece(s * 0.171, 0.136, 0.078, 0.036, -0.325, -0.313, COLORS.iron),
    ...[-1, 1].map((e) => rod([s * 0.171 + e * 0.036, -0.318, 0.136], [s * 0.171, -0.235, 0.136], 0.006, 0.006, COLORS.iron, 5)),
    rod([s * 0.171, -0.24, 0.136], [s * 0.13, -0.04, 0.06], 0.009, 0.009, COLORS.belt, 5),
  ]),
  // A short riding cape in the owner's colour, blown back from the shoulders.
  [PeasantPart.Cape]: [
    { sides: 24, folds: 6, rings: [
      [-0.175, 0.35, 0.03, WHITE, -0.255, 0.55], [-0.1, 0.34, 0.034, WHITE, -0.22, 0.45], [0, 0.31, 0.04, WHITE, -0.17, 0.32], [0.1, 0.28, 0.05, WHITE, -0.128, 0.18],
      [0.19, 0.26, 0.09, WHITE, -0.086, 0.06], [0.236, 0.236, 0.17, WHITE, -0.02], [0.27, 0.17, 0.144, WHITE, -0.004],
    ] },
  ],
  [PeasantPart.HorseBlanket]: [BLANKET],
  [PeasantPart.HorseSaddle]: [{ ...BLANKET, color: null, trim: COLORS.string } satisfies ClothDrape, ...HORSE_SADDLE],
} as const;
