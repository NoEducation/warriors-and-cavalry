// What a shooter loads with: an arrow and a bolt, each from its nock at the origin along +z, and a crossbow's string.
import { FIGURE_COLORS as COLORS } from './figure-colors';
import { rod } from './part-piece';
import { PeasantPart } from './peasant-part';

/** Distances along the crossbow from the grip toward its nose, and how high above the hand its bolt lies. */
export const CROSSBOW = Object.freeze({ nose: 0.41, stringRest: 0.235, stringCaught: 0.12, groove: 0.046 });

export const SHOT_PARTS = {
  [PeasantPart.Arrow]: [
    rod([0, 0, 0], [0, 0, 0.4], 0.0065, 0.0065, COLORS.handle, 5),
    rod([0, 0, 0.012], [0, 0, 0.075], 0.017, 0.013, COLORS.fletching, 4),
    rod([0, 0, 0.395], [0, 0, 0.445], 0.013, 0.002, COLORS.iron, 4),
  ],
  [PeasantPart.Bolt]: [
    rod([0, 0, 0], [0, 0, 0.25], 0.006, 0.006, COLORS.fletching, 5),
    rod([0, 0, 0.25], [0, 0, 0.29], 0.011, 0.002, COLORS.iron, 4),
  ],
  // Drawn one tile deep from the bow's tips (z = 0) back to the catch (z = -1); `SoldierFigure` scales it to the draw.
  [PeasantPart.CrossbowString]: [-1, 1].map((s) => rod([s * 0.2, 0, 0], [0, 0.02, -1], 0.0035, 0.0035, COLORS.string, 4)),
} as const;
