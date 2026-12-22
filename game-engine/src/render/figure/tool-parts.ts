// The tools peasants work with, in arm space (gripped at the hand), on round ash shafts.
import type { FigureProfile } from '../figure-profile';
import { FIGURE_COLORS as COLORS } from './figure-colors';
import { PEASANT_JOINTS } from './figure-joints';
import { PeasantPart } from './peasant-part';
import { piece, rod } from './part-piece';

const HAND = PEASANT_JOINTS.hand;
const shaft = (end: number): FigureProfile => rod([0, HAND, -0.065], [0, HAND, end], 0.0145, 0.012, COLORS.handle, 8);

export const TOOL_PARTS = {
  // A felling axe: a wedge that widens to its edge.
  [PeasantPart.Axe]: [
    shaft(0.37),
    { sides: 10, at: [0, HAND, 0.33], rings: [
      [-0.026, 0.03, 0.04, COLORS.iron], [0.02, 0.034, 0.046, COLORS.iron], [0.055, 0.02, 0.058, COLORS.blade], [0.092, 0.008, 0.1, COLORS.blade], [0.106, 0.002, 0.08, COLORS.blade],
    ] },
  ],
  // A pick whose two points curve back.
  [PeasantPart.Pick]: [
    shaft(0.375),
    rod([0, HAND - 0.026, 0.35], [0, HAND + 0.026, 0.35], 0.02, 0.02, COLORS.iron, 8),
    ...[-1, 1].flatMap((s) => [
      rod([0, HAND + s * 0.02, 0.352], [0, HAND + s * 0.085, 0.342], 0.016, 0.012, COLORS.iron, 6),
      rod([0, HAND + s * 0.083, 0.343], [0, HAND + s * 0.145, 0.312], 0.012, 0.002, COLORS.blade, 6),
    ]),
  ],
  // A hoe: a broad blade on a bent neck.
  [PeasantPart.Hoe]: [
    shaft(0.37),
    rod([0, HAND, 0.345], [0, HAND, 0.385], 0.018, 0.015, COLORS.iron, 8),
    rod([0, HAND, 0.38], [0, HAND - 0.035, 0.375], 0.011, 0.01, COLORS.iron, 6),
    piece(0, 0.37, 0.13, 0.009, HAND - 0.1, HAND - 0.026, COLORS.iron, 0.6),
    piece(0, 0.37, 0.132, 0.006, HAND - 0.108, HAND - 0.098, COLORS.blade),
  ],
} as const;
