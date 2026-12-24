// The gear research gives archers, and the crossbowman's: spaces as in `soldier-parts.ts`.
import type { FigureProfile, Ring } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { PEASANT_JOINTS } from './figure-joints';
import { type PartPoint, piece, rod } from './part-piece';
import { PeasantPart } from './peasant-part';

const HAND = PEASANT_JOINTS.hand;
const YEW = Object.freeze({ belly: 0xa8683a, horn: 0xe6dcc0 });
/** The longbow's limb from the grip to a tip: distance along the bow, thickness and how far it bends to the string. */
const LIMB = [[0.03, 0.036, 0.014], [0.14, 0.032, 0.006], [0.27, 0.028, -0.024], [0.38, 0.022, -0.07], [0.45, 0.014, -0.112]] as const;
const limb = (side: 1 | -1): Ring[] => LIMB.map(([y, w, z]): Ring => [HAND + side * y, w, w * 1.2, YEW.belly, z]);

/** A quiver at `x` across the back, leaning by `lean`, holding `count` arrows with `tip` fletching. */
function quiver(x: number, lean: number, count: number, tip: number): FigureProfile[] {
  const at = (along: number, dx: number, dz: number): PartPoint => [x - Math.sin(lean) * along + dx, 0.12 + Math.cos(lean) * along, -0.13 + dz];
  const arrows = Array.from({ length: count }, (_, i) => {
    const [dx, dz, top] = [0.026 * Math.cos(2.4 * i), 0.022 * Math.sin(2.4 * i), 0.22 + 0.014 * (i % 3)];
    return [rod(at(0.1, dx, dz), at(top, dx, dz), 0.004, 0.004, COLORS.handle, 4), rod(at(top - 0.055, dx, dz), at(top, dx, dz), 0.016, 0.012, i % 2 ? COLORS.fletching : tip, 4)];
  });
  return [
    { sides: 10, turn: [0, 0, lean], at: [x, 0.12, -0.13], rings: [
      [-0.17, 0.056, 0.05, COLORS.guard], [-0.15, 0.068, 0.06, COLORS.quiver], [0.1, 0.092, 0.078, COLORS.quiver], [0.102, 0.098, 0.084, COLORS.guard], [0.122, 0.098, 0.084, COLORS.guard], [0.13, 0.08, 0.066, COLORS.lining],
    ] },
    ...arrows.flat(),
  ];
}

export const MARKSMAN_PARTS = {
  // Two brass-bound quivers crossed on the back, full of white and gold fletched arrows.
  [PeasantPart.FullQuiver]: [
    ...quiver(0.03, -0.42, 9, 0xd9a441), ...quiver(-0.04, 0.42, 6, 0xd9a441),
    rod([0.105, 0.225, 0.07], [-0.096, 0.03, 0.082], 0.013, 0.013, COLORS.strap, 5), rod([-0.105, 0.225, 0.07], [0.096, 0.03, 0.082], 0.013, 0.013, COLORS.strap, 5),
  ],
  // A bow as tall as its archer, of pale yew with horn tips.
  [PeasantPart.Longbow]: [
    { sides: 8, rings: [...limb(-1).reverse(), ...limb(1)] },
    ...([-1, 1] as const).map((s) => rod([0, HAND + s * 0.445, -0.11], [0, HAND + s * 0.49, -0.128], 0.01, 0.004, YEW.horn, 6)),
    { sides: 8, rings: [[HAND - 0.04, 0.044, 0.05, COLORS.fletchingTip, 0.014], [HAND + 0.04, 0.044, 0.05, COLORS.fletchingTip, 0.014]] },
    rod([0, HAND - 0.45, -0.113], [0, HAND + 0.45, -0.113], 0.003, 0.003, COLORS.string, 4),
  ],
  // A padded coat in the owner's colour, quilted in rolls, with a high collar.
  [PeasantPart.Gambeson]: [
    { sides: 28, folds: 14, rings: [
      [-0.12, 0.24, 0.2, COLORS.lining], [-0.14, 0.298, 0.258, WHITE, 0, 0.07], [-0.09, 0.278, 0.238, 0xd8d8d8, 0, 0.07], [-0.04, 0.252, 0.212, WHITE, 0, 0.06], [0.004, 0.218, 0.18, 0xd8d8d8],
    ] },
    { sides: 28, folds: 14, rings: [
      [0, 0.216, 0.178, COLORS.belt], [0.04, 0.216, 0.178, COLORS.belt], [0.041, 0.21, 0.17, WHITE, 0, 0.03], [0.1, 0.234, 0.19, 0xd8d8d8, 0.003, 0.04], [0.16, 0.254, 0.2, WHITE, 0.006, 0.04],
      [0.215, 0.25, 0.182, 0xd8d8d8, 0.003, 0.03], [0.258, 0.176, 0.138, WHITE], [0.29, 0.118, 0.118, WHITE],
    ] },
    piece(0, 0.092, 0.036, 0.008, 0.006, 0.036, COLORS.guard),
  ],
  // A peaked cap turned up behind, with a long white feather.
  [PeasantPart.FeatheredCap]: [
    { sides: 16, rings: [
      [0.1, 0.15, 0.17, COLORS.lining], [0.096, 0.19, 0.25, WHITE, 0.03], [0.108, 0.186, 0.24, WHITE, 0.026], [0.122, 0.158, 0.176, 0xc8c8c8], [0.16, 0.142, 0.156, WHITE, -0.004], [0.2, 0.09, 0.11, WHITE, -0.02], [0.216, 0.03, 0.05, WHITE, -0.034],
    ] },
    { sides: 6, turn: [-0.85, 0, -0.25], at: [0.07, 0.125, 0.02], rings: [
      [0, 0.008, 0.012, COLORS.fletching], [0.06, 0.014, 0.05, COLORS.fletching], [0.16, 0.012, 0.056, COLORS.fletching], [0.24, 0.004, 0.012, COLORS.fletching],
    ] },
  ],
  // A stocked crossbow pointing forward from the hand: a steel bow across its nose, a loaded bolt and a stirrup.
  [PeasantPart.Crossbow]: [
    piece(0, 0.1, 0.036, 0.5, HAND - 0.005, HAND + 0.038, COLORS.handle),
    piece(0, 0.02, 0.01, 0.1, HAND - 0.05, HAND - 0.036, COLORS.iron),
    ...[-1, 1].flatMap((s) => [
      rod([0, HAND + 0.02, 0.33], [s * 0.12, HAND + 0.02, 0.305], 0.017, 0.014, COLORS.blade, 6),
      rod([s * 0.12, HAND + 0.02, 0.305], [s * 0.2, HAND + 0.02, 0.235], 0.014, 0.008, COLORS.blade, 6),
      rod([s * 0.2, HAND + 0.022, 0.235], [0, HAND + 0.042, 0.12], 0.0035, 0.0035, COLORS.string, 4),
      rod([s * 0.03, HAND + 0.015, 0.34], [s * 0.024, HAND + 0.015, 0.41], 0.007, 0.007, COLORS.iron, 5),
    ]),
    rod([-0.028, HAND + 0.015, 0.41], [0.028, HAND + 0.015, 0.41], 0.007, 0.007, COLORS.iron, 5),
    rod([0, HAND + 0.046, 0.12], [0, HAND + 0.046, 0.37], 0.006, 0.006, COLORS.fletching, 5),
    rod([0, HAND + 0.046, 0.37], [0, HAND + 0.046, 0.41], 0.011, 0.002, COLORS.iron, 4),
  ],
  // A tall painted shield carried on the back, with a ridge down its middle.
  [PeasantPart.Pavise]: [
    piece(0, -0.125, 0.3, 0.02, -0.2, 0.3, COLORS.strap), piece(0, -0.139, 0.284, 0.016, -0.184, 0.284, WHITE),
    piece(0, -0.152, 0.07, 0.024, -0.2, 0.3, 0xd8d8d8), piece(0, -0.15, 0.284, 0.008, 0.03, 0.07, COLORS.guard),
  ],
} as const;
