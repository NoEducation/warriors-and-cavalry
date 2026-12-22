// What peasants carry and work with: load bundles in torso space, tools in arm space (gripped at the hand).
import { FIGURE_COLORS as COLORS } from './figure-colors';
import { PEASANT_JOINTS } from './figure-joints';
import { PeasantPart } from './peasant-part';
import { piece } from './part-piece';

const HAND = PEASANT_JOINTS.hand;

export const TOOL_PARTS = {
  [PeasantPart.LogBundle]: [
    piece(0, -0.13, 0.36, 0.07, 0.26, 0.33, COLORS.log),
    piece(0, -0.13, 0.38, 0.06, 0.33, 0.39, COLORS.logEnd),
    piece(0, -0.13, 0.34, 0.07, 0.39, 0.46, COLORS.log),
  ],
  [PeasantPart.StoneBundle]: [piece(0, -0.18, 0.2, 0.16, 0.12, 0.3, COLORS.stone), piece(0, -0.1, 0.22, 0.02, 0.14, 0.3, COLORS.strap)],
  [PeasantPart.SwordBundle]: [
    piece(0, -0.15, 0.06, 0.1, 0.1, 0.48, COLORS.blade),
    piece(0, -0.15, 0.18, 0.12, 0.38, 0.41, COLORS.handle),
    piece(0, -0.1, 0.2, 0.02, 0.2, 0.26, COLORS.strap),
  ],
  [PeasantPart.ArmourBundle]: [piece(0, -0.17, 0.22, 0.12, 0.14, 0.34, COLORS.iron, 0.8), piece(0, -0.1, 0.24, 0.02, 0.2, 0.26, COLORS.strap)],
  [PeasantPart.OreBundle]: [piece(0, -0.17, 0.18, 0.14, 0.12, 0.26, COLORS.ore, 0.8), piece(0, -0.1, 0.2, 0.02, 0.14, 0.26, COLORS.strap)],
  [PeasantPart.SackBundle]: [piece(0, -0.17, 0.22, 0.15, 0.1, 0.36, COLORS.sack, 0.7), piece(0, -0.17, 0.08, 0.06, 0.36, 0.4, COLORS.strap)],
  [PeasantPart.Axe]: [
    piece(0, 0.15, 0.03, 0.42, HAND - 0.015, HAND + 0.015, COLORS.handle),
    piece(0, 0.33, 0.025, 0.08, HAND - 0.02, HAND + 0.09, COLORS.blade),
  ],
  [PeasantPart.Pick]: [
    piece(0, 0.15, 0.03, 0.42, HAND - 0.015, HAND + 0.015, COLORS.handle),
    piece(0, 0.35, 0.03, 0.04, HAND - 0.1, HAND + 0.1, COLORS.iron),
  ],
  [PeasantPart.Hoe]: [
    piece(0, 0.15, 0.03, 0.46, HAND - 0.015, HAND + 0.015, COLORS.handle),
    piece(0, 0.37, 0.12, 0.03, HAND - 0.07, HAND, COLORS.iron),
  ],
} as const;
