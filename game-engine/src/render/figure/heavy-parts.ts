// The gear of the Knight and the Berserker.
import type { FigureProfile } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { PEASANT_JOINTS } from './figure-joints';
import { PeasantPart } from './peasant-part';
import { piece } from './part-piece';

const HAND = PEASANT_JOINTS.hand;

export const HEAVY_PARTS = {
  [PeasantPart.Mane]: [
    piece(0, 0, 0.091, 0.145, 0.145, 0.196, 0xbe5022, 0.78),
    piece(0, 0.104, 0.068, 0.052, -0.132, -0.025, 0x942d10, 1.65),
    piece(0, 0.093, 0.154, 0.078, -0.04, 0.045, 0xc6531b),
    piece(0, 0.109, 0.086, 0.058, -0.096, -0.076, COLORS.guard),
    ...[-1, 1].map((s) => piece(s * 0.046, 0.087, 0.022, 0.033, 0.05, 0.148, 0x109acf)),
  ],
  [PeasantPart.Mantle]: [
    ...[-1, 1].flatMap((s) => [
      piece(s * 0.142, 0, 0.17, 0.233, 0.195, 0.305, 0x604637, 0.79),
      piece(s * 0.119, -0.01, 0.158, 0.21, 0.287, 0.347, 0x947960, 0.68),
      piece(s * 0.128, 0.113, 0.047, 0.026, 0.224, 0.27, COLORS.guard),
    ]),
  ],
  [PeasantPart.WarAxe]: [
    piece(0, 0.135, 0.042, 0.705, HAND - 0.021, HAND + 0.021, 0x60351d),
    piece(0, 0.398, 0.074, 0.094, HAND - 0.11, HAND + 0.11, COLORS.plateDark),
    ...[-1, 1].map((s) => piece(0, 0.398, 0.054, s > 0 ? 0.09 : 0.235,
      HAND + s * 0.126 - 0.06, HAND + s * 0.126 + 0.06, COLORS.blade, s > 0 ? 2.6 : 0.39)),
  ],
  [PeasantPart.Knife]: [
    piece(0, 0.03, 0.03, 0.08, HAND - 0.015, HAND + 0.015, COLORS.handle),
    piece(0, 0.16, 0.045, 0.18, HAND - 0.01, HAND + 0.01, COLORS.blade),
  ],
  [PeasantPart.KnightHelm]: [{ sides: 8, rings: [
    [0.006, 0.156, 0.183, COLORS.plateDark, 0.011], [0.093, 0.19, 0.223, COLORS.eyes, 0.011],
    [0.114, 0.187, 0.22, COLORS.plate, 0.011], [0.163, 0.171, 0.191, COLORS.plate],
    [0.197, 0.111, 0.13, COLORS.plate],
  ] }],
  [PeasantPart.Plate]: [
    { sides: 6, rings: [
      [0.089, 0.235, 0.19, COLORS.plate],
      [0.224, 0.312, 0.248, COLORS.plate, 0.007], [0.301, 0.215, 0.166, COLORS.plate],
    ] },
    ...[-0.137, 0.137].map((x): FigureProfile => ({ sides: 4, at: [x, 0, 0], rings: [
      [0.225, 0.193, 0.227, COLORS.plateDark], [0.275, 0.177, 0.215, COLORS.plate],
      [0.311, 0.093, 0.125, COLORS.plate],
    ] })),
  ],
  [PeasantPart.Sword]: [
    piece(0, 0.03, 0.03, 0.08, HAND - 0.015, HAND + 0.015, COLORS.handle),
    piece(0, 0.075, 0.14, 0.02, HAND - 0.015, HAND + 0.015, COLORS.guard),
    piece(0, 0.28, 0.04, 0.4, HAND - 0.01, HAND + 0.01, COLORS.blade),
  ],
  [PeasantPart.HeaterShield]: [
    { sides: 4, at: [0.059, 0.1, 0], rings: [
      [-0.353, 0.04, 0.026, WHITE], [-0.245, 0.04, 0.35, WHITE],
      [-0.032, 0.04, 0.39, COLORS.iron], [-0.012, 0.04, 0.39, COLORS.iron],
    ] },
    piece(0.074, 0, 0.012, 0.035, -0.225, 0.064, COLORS.guard),
    piece(0.075, 0, 0.014, 0.21, -0.053, -0.02, COLORS.guard),
  ],
} as const;
