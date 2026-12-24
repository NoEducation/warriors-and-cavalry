// The gear every soldier gets as the whole army improves: a padded collar, steel shoulders, a pouch with a whetstone and
// a sash in the owner's colour. In torso space, wide enough to lie over any kind's own clothes.
import type { FigureProfile } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { piece, rod } from './part-piece';
import { PeasantPart } from './peasant-part';

const QUILT = Object.freeze({ light: 0xa39470, dark: 0x8d7e5c });

export const ARMY_PARTS = {
  // A thick quilted collar over the shoulders, edged in leather.
  [PeasantPart.PaddedCollar]: [
    { sides: 28, folds: 14, rings: [
      [0.168, 0.3, 0.22, COLORS.lining], [0.156, 0.376, 0.284, COLORS.strap, 0, 0.05], [0.172, 0.38, 0.288, COLORS.strap, 0, 0.05], [0.176, 0.37, 0.28, QUILT.light, 0, 0.06],
      [0.212, 0.326, 0.248, QUILT.dark, 0, 0.05], [0.244, 0.262, 0.206, QUILT.light, 0, 0.04], [0.268, 0.19, 0.166, QUILT.dark], [0.292, 0.172, 0.156, QUILT.light], [0.3, 0.13, 0.12, COLORS.lining],
    ] },
  ],
  // Three overlapping plates on each shoulder, the top one ridged and edged in brass.
  [PeasantPart.SteelShoulders]: [-1, 1].flatMap((s): FigureProfile[] => [
    { sides: 12, turn: [0, 0, -s * 0.62], at: [s * 0.146, 0.236, 0], rings: [[-0.072, 0.108, 0.142, COLORS.plateDark], [-0.066, 0.118, 0.152, COLORS.plate], [-0.03, 0.112, 0.146, COLORS.plate]] },
    { sides: 12, turn: [0, 0, -s * 0.62], at: [s * 0.146, 0.236, 0], rings: [[-0.036, 0.122, 0.158, COLORS.plateDark], [-0.03, 0.13, 0.166, COLORS.plate], [0.004, 0.118, 0.152, COLORS.plate]] },
    { sides: 12, turn: [0, 0, -s * 0.62], at: [s * 0.146, 0.236, 0], rings: [
      [-0.002, 0.13, 0.168, COLORS.guard], [0.006, 0.136, 0.174, COLORS.guard], [0.008, 0.13, 0.168, COLORS.plate], [0.034, 0.1, 0.132, COLORS.plate], [0.05, 0.03, 0.05, COLORS.plate],
    ] },
    rod([s * 0.17, 0.27, -0.045], [s * 0.17, 0.27, 0.045], 0.009, 0.009, COLORS.guard, 6),
  ]),
  // A leather pouch at the front of the right hip, and a whetstone hanging beside it on a thong.
  [PeasantPart.WhetstonePouch]: [
    piece(-0.07, 0.115, 0.066, 0.036, -0.044, 0.022, COLORS.strap, 0.86), piece(-0.07, 0.119, 0.07, 0.036, -0.004, 0.026, COLORS.belt, 0.92), piece(-0.07, 0.139, 0.014, 0.006, -0.008, 0.006, COLORS.guard),
    rod([-0.116, 0.02, 0.098], [-0.12, -0.03, 0.104], 0.004, 0.004, COLORS.string, 4),
    piece(-0.121, 0.105, 0.022, 0.018, -0.092, -0.026, COLORS.stone, 0.9),
  ],
  // A broad sash from the left shoulder to the right hip, its ends hanging from a knot.
  [PeasantPart.Sash]: [
    { sides: 24, turn: [0, 0, 0.72], at: [0, 0.128, 0], rings: [[-0.027, 0.36, 0.256, WHITE], [-0.024, 0.37, 0.264, WHITE], [0.024, 0.37, 0.264, WHITE], [0.027, 0.36, 0.256, WHITE]] },
    rod([-0.128, 0.016, 0.03], [-0.15, 0.012, 0.034], 0.026, 0.02, WHITE, 8),
    rod([-0.146, 0.01, 0.024], [-0.166, -0.11, 0.0], 0.014, 0.022, WHITE, 6), rod([-0.146, 0.01, 0.044], [-0.164, -0.085, 0.062], 0.013, 0.02, WHITE, 6),
  ],
} as const;
