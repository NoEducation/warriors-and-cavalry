// The gear research gives spearmen and knights: a winged spear, a mail hauberk, a crest and a surcoat. Spaces as in
// `soldier-parts.ts` and `heavy-parts.ts`.
import type { FigureProfile } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { PEASANT_JOINTS } from './figure-joints';
import { piece, rod } from './part-piece';
import { PeasantPart } from './peasant-part';

const HAND = PEASANT_JOINTS.hand;
const MAIL = Object.freeze({ light: 0x858c92, dark: 0x656b71 });

export const IMPROVED_PARTS = {
  // A longer spear: a broad bright head with two wings below it, and a butt spike.
  [PeasantPart.WingedSpear]: [
    rod([0, HAND, -0.36], [0, HAND, 0.62], 0.0135, 0.0125, COLORS.handle, 8),
    rod([0, HAND, -0.36], [0, HAND, -0.44], 0.014, 0.003, COLORS.iron, 6),
    rod([0, HAND, 0.58], [0, HAND, 0.7], 0.019, 0.013, COLORS.guard, 8),
    rod([-0.06, HAND, 0.675], [0.06, HAND, 0.675], 0.01, 0.01, COLORS.blade, 6),
    { sides: 4, turn: [Math.PI / 2, 0, 0], at: [0, HAND, 0.69], rings: [
      [0, 0.026, 0.018, COLORS.blade], [0.045, 0.078, 0.018, COLORS.blade], [0.1, 0.062, 0.015, COLORS.blade], [0.22, 0.004, 0.003, COLORS.blade],
    ] },
  ],
  // A coat of mail to the thighs with short sleeves, belted at the waist.
  [PeasantPart.Hauberk]: [
    { sides: 28, folds: 14, rings: [
      [-0.13, 0.25, 0.21, MAIL.dark], [-0.145, 0.292, 0.25, MAIL.light, 0, 0.07], [-0.1, 0.276, 0.236, MAIL.dark, 0, 0.06],
      [-0.055, 0.258, 0.218, MAIL.light, 0, 0.05], [0.0, 0.226, 0.186, MAIL.dark],
    ] },
    { sides: 20, rings: [
      [0, 0.222, 0.184, COLORS.belt], [0.04, 0.222, 0.184, COLORS.belt], [0.041, 0.212, 0.172, MAIL.light], [0.09, 0.23, 0.188, MAIL.dark, 0.003],
      [0.14, 0.246, 0.198, MAIL.light, 0.006], [0.19, 0.254, 0.194, MAIL.dark, 0.004], [0.225, 0.24, 0.172, MAIL.light, 0.002], [0.262, 0.17, 0.134, MAIL.dark, -0.002],
    ] },
    ...[-1, 1].map((s): FigureProfile => ({ sides: 12, turn: [0, 0, s * 0.18], at: [s * 0.12, 0.25, 0], rings: [
      [-0.12, 0.086, 0.094, MAIL.dark], [-0.115, 0.1, 0.11, MAIL.light], [-0.06, 0.1, 0.112, MAIL.dark], [-0.01, 0.102, 0.114, MAIL.light], [0.03, 0.05, 0.06, MAIL.light],
    ] })),
  ],
  // A tall horsehair crest in the owner's colour, along the top of the great helm.
  [PeasantPart.Crest]: [
    rod([0, 0.186, 0], [0, 0.216, -0.004], 0.022, 0.016, COLORS.guard, 8),
    ...[0.075, 0.045, 0.012, -0.022, -0.055, -0.085].map((z): FigureProfile => ({ sides: 8, turn: [0.55 - 9 * (0.075 - z), 0, 0], at: [0, 0.2 - 0.25 * Math.abs(z), 0.4 * z], rings: [
      [0, 0.018, 0.03, WHITE], [0.05, 0.034, 0.05, WHITE], [0.1, 0.03, 0.046, WHITE], [0.14, 0.006, 0.01, WHITE],
    ] })),
  ],
  // A long surcoat in the owner's colour over the plate, with a brass cross on the chest and a sword belt.
  [PeasantPart.Surcoat]: [
    { sides: 24, folds: 8, rings: [
      [-0.2, 0.28, 0.24, COLORS.lining, 0, 0.1], [-0.22, 0.34, 0.3, WHITE, 0, 0.13], [-0.12, 0.306, 0.266, WHITE, 0, 0.09], [-0.05, 0.28, 0.242, WHITE, 0, 0.05], [0.03, 0.234, 0.194, WHITE],
    ] },
    { sides: 18, rings: [
      [0.028, 0.24, 0.202, COLORS.belt], [0.056, 0.24, 0.202, COLORS.belt], [0.057, 0.23, 0.19, WHITE], [0.13, 0.258, 0.218, WHITE, 0.012],
      [0.19, 0.266, 0.222, WHITE, 0.012], [0.236, 0.236, 0.184, WHITE, 0.004], [0.27, 0.15, 0.134, WHITE],
    ] },
    piece(0, 0.121, 0.026, 0.012, 0.08, 0.22, COLORS.guard), piece(0, 0.121, 0.1, 0.012, 0.15, 0.176, COLORS.guard),
  ],
} as const;
