// What peasants wear on their heads: a broad straw hat, or a wool hood with a cape.
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { PeasantPart } from './peasant-part';

export const GARB_PARTS = {
  [PeasantPart.Hat]: [{ sides: 18, folds: 5, rings: [
    [0.108, 0.13, 0.15, COLORS.lining], [0.1, 0.296, 0.306, WHITE, 0, 0.06], [0.107, 0.3, 0.31, WHITE, 0, 0.06],
    [0.126, 0.16, 0.178, COLORS.strap], [0.142, 0.15, 0.168, WHITE], [0.172, 0.138, 0.152, WHITE],
    [0.194, 0.1, 0.112, WHITE, -0.002], [0.203, 0.04, 0.05, WHITE, -0.004],
  ] }],
  [PeasantPart.Hood]: [
    { sides: 20, folds: 7, rings: [
      [-0.075, 0.23, 0.17, COLORS.lining], [-0.09, 0.335, 0.25, WHITE, 0, 0.12], [-0.045, 0.305, 0.22, WHITE, 0, 0.06],
      [-0.012, 0.21, 0.17, WHITE], [0.02, 0.13, 0.13, WHITE, -0.004],
    ] },
    { sides: 16, rings: [
      [0.005, 0.128, 0.124, WHITE, -0.012], [0.05, 0.134, 0.124, WHITE, -0.024], [0.09, 0.146, 0.142, WHITE, -0.02],
      [0.125, 0.144, 0.158, WHITE, -0.008], [0.152, 0.118, 0.14, WHITE, -0.012], [0.172, 0.07, 0.1, WHITE, -0.026], [0.18, 0.03, 0.05, WHITE, -0.045],
    ] },
  ],
} as const;
