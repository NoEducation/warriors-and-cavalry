// What the warhorse wears on its body: a caparison in the owner's colour in two halves, bordered in brass, and a war
// saddle between them with a high bow and back. In the horse's own space.
import type { ClothDrape } from '../cloth-drape';
import type { FigureProfile } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { type PartShape, piece } from './part-piece';

const FORWARD = [Math.PI / 2, 0, 0] as const;
const CLOTH = { point: 0.045, fold: 0.07, color: WHITE, trim: null, border: 0.02, lining: COLORS.lining } as const;

/** The two halves of the caparison: over the rump and over the chest. */
const HALVES: readonly ClothDrape[] = [
  { ...CLOTH, strips: 14, stations: [
    [-0.402, 0.003, 0.6, 0.35], [-0.375, 0.086, 0.655, 0.335], [-0.3, 0.126, 0.682, 0.33], [-0.2, 0.133, 0.69, 0.355], [-0.1, 0.126, 0.678, 0.41],
  ] },
  { ...CLOTH, strips: 12, stations: [
    [0.115, 0.127, 0.69, 0.4], [0.19, 0.129, 0.695, 0.36], [0.27, 0.122, 0.68, 0.34], [0.335, 0.088, 0.645, 0.34], [0.368, 0.003, 0.6, 0.35],
  ] },
];

export const HORSE_CLOTH: PartShape = HALVES;

/** A raised end of the saddle at `z`, `width` across and `top` high, edged in brass. */
const bow = (z: number, width: number, top: number, lean: number): FigureProfile => ({ sides: 14, turn: [lean, 0, 0], at: [0, 0.66, z], rings: [
  [-0.02, width, 0.044, COLORS.quiver], [0.5 * top, 0.96 * width, 0.034, COLORS.quiver], [0.82 * top, 0.74 * width, 0.03, COLORS.guard], [top, 0.4 * width, 0.02, COLORS.guard],
] });

/** The war saddle with its leather flaps and girth. */
export const HORSE_SADDLE: PartShape = [
  { stations: [[-0.1, 0.121, 0.682, 0.53], [0, 0.125, 0.69, 0.47], [0.1, 0.124, 0.69, 0.5]], strips: 4, point: 0, fold: 0, color: COLORS.leather, trim: COLORS.belt, border: 0.014, lining: COLORS.belt } satisfies ClothDrape,
  { sides: 16, turn: FORWARD, at: [0, 0.528, 0.02], rings: [[0, 0.243, 0.272, COLORS.belt], [0.035, 0.243, 0.276, COLORS.belt]] },
  { sides: 14, rings: [[0.67, 0.18, 0.24, COLORS.quiver], [0.698, 0.17, 0.22, COLORS.quiver], [0.708, 0.1, 0.16, COLORS.quiver]] },
  bow(0.112, 0.16, 0.115, 0.12), bow(-0.112, 0.2, 0.14, -0.2),
];

export const HORSE_TACK: PartShape = [
  // The cloth's brass border, and a brass cross on each flank.
  ...HALVES.map((half): ClothDrape => ({ ...half, color: null, trim: COLORS.guard })),
  ...[-1, 1].flatMap((s) => [piece(s * 0.134, -0.235, 0.012, 0.026, 0.41, 0.57, COLORS.guard), piece(s * 0.1345, -0.235, 0.012, 0.13, 0.488, 0.514, COLORS.guard)]),
  ...HORSE_SADDLE,
];
