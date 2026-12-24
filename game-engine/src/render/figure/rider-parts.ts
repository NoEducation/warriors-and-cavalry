// What only a mounted knight has besides its horse: armoured legs astride (in torso space), and the lance and its pennon
// (in arm space, gripped at the hand).
import type { FigureProfile } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { PEASANT_JOINTS } from './figure-joints';
import { piece, rod } from './part-piece';
import { PeasantPart } from './peasant-part';

const HAND = PEASANT_JOINTS.hand;
const FORWARD = [Math.PI / 2, 0, 0] as const;
const LANCE = Object.freeze({ wood: 0xc9b48a, stripe: 0x8a3b2a, length: 1.02 });

export const RIDER_PARTS = {
  // Thigh plates, a winged knee, shin plates, pointed steel shoes with brass spurs, and stirrups on their straps.
  [PeasantPart.RiderLegs]: [-1, 1].flatMap((s) => [
    rod([s * 0.05, 0, 0], [s * 0.152, -0.066, 0.13], 0.06, 0.047, COLORS.mail, 10),
    rod([s * 0.088, -0.012, 0.045], [s * 0.153, -0.06, 0.13], 0.058, 0.051, COLORS.plate, 10),
    rod([s * 0.148, -0.05, 0.128], [s * 0.16, -0.088, 0.146], 0.054, 0.05, COLORS.plateDark, 10),
    rod([s * 0.165, -0.064, 0.14], [s * 0.212, -0.064, 0.13], 0.036, 0.012, COLORS.guard, 8),
    rod([s * 0.154, -0.09, 0.136], [s * 0.164, -0.17, 0.118], 0.046, 0.044, COLORS.plate, 10),
    rod([s * 0.164, -0.17, 0.118], [s * 0.17, -0.275, 0.1], 0.044, 0.03, COLORS.plate, 10),
    { sides: 10, turn: FORWARD, at: [s * 0.171, -0.29, 0.1], rings: [
      [-0.04, 0.04, 0.044, COLORS.plateDark], [0, 0.06, 0.052, COLORS.plate], [0.05, 0.062, 0.044, COLORS.plateDark], [0.06, 0.058, 0.04, COLORS.plate], [0.1, 0.044, 0.03, COLORS.plate], [0.14, 0.008, 0.01, COLORS.plate],
    ] } satisfies FigureProfile,
    rod([s * 0.171, -0.27, 0.062], [s * 0.171, -0.262, 0.012], 0.006, 0.004, COLORS.guard, 5),
    piece(s * 0.171, 0.136, 0.078, 0.036, -0.325, -0.313, COLORS.iron),
    ...[-1, 1].map((e) => rod([s * 0.171 + e * 0.036, -0.318, 0.136], [s * 0.171, -0.235, 0.136], 0.006, 0.006, COLORS.iron, 5)),
    rod([s * 0.171, -0.24, 0.136], [s * 0.13, -0.04, 0.06], 0.009, 0.009, COLORS.belt, 5),
  ]),
  // A long lance spiralled in red, with a wide steel hand guard and a bright leaf head.
  [PeasantPart.Lance]: [
    rod([0, HAND, -0.34], [0, HAND, -0.02], 0.024, 0.016, LANCE.wood, 8),
    { sides: 14, turn: FORWARD, at: [0, HAND, 0.045], rings: [[0, 0.13, 0.13, COLORS.plate], [0.012, 0.126, 0.126, COLORS.guard], [0.02, 0.112, 0.112, COLORS.plate], [0.075, 0.05, 0.05, COLORS.plate], [0.11, 0.038, 0.038, COLORS.guard]] },
    ...Array.from({ length: 9 }, (_, i) => rod([0, HAND, -0.02 + (i * LANCE.length) / 9], [0, HAND, -0.02 + ((i + 1) * LANCE.length) / 9], 0.021 - 0.001 * i, 0.02 - 0.001 * i, i % 2 ? LANCE.stripe : LANCE.wood, 8)),
    { sides: 6, turn: FORWARD, at: [0, HAND, LANCE.length - 0.03], rings: [[0, 0.03, 0.03, COLORS.guard], [0.03, 0.026, 0.026, COLORS.blade], [0.06, 0.056, 0.022, COLORS.blade], [0.17, 0.003, 0.003, COLORS.blade]] },
  ],
  // A swallow-tailed pennon in the owner's colour behind the head, trailing to the lance's lower side.
  [PeasantPart.Pennon]: [0, 1].flatMap((tail) => [
    { sides: 6, at: [0, HAND, LANCE.length - 0.115], rings: [
      [-0.27, 0.006, 0.012, WHITE, tail ? 0.05 : -0.055], [-0.16, 0.012, 0.062, WHITE, tail ? 0.026 : -0.03], [-0.06, 0.014, 0.088, WHITE, tail ? 0.02 : -0.022], [0, 0.012, 0.084, WHITE, tail ? 0.022 : -0.022],
    ] } satisfies FigureProfile,
  ]),
} as const;
