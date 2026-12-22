// The gear of the Spearman and the Archer: head parts in head space, shields in left-forearm space, weapons in arm space
// (gripped at the hand), the rest in torso space.
import type { Ring } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { PEASANT_JOINTS } from './figure-joints';
import { piece, rod } from './part-piece';
import { PeasantPart } from './peasant-part';

const HAND = PEASANT_JOINTS.hand;
/** The longbow's limb from the grip to a tip: distance along the bow, thickness and how far it bends to the string. */
const LIMB = [[0.03, 0.03, 0.012], [0.1, 0.027, 0.004], [0.19, 0.024, -0.022], [0.27, 0.019, -0.064], [0.335, 0.012, -0.112]] as const;
const limb = (side: 1 | -1): Ring[] => LIMB.map(([y, w, z]): Ring => [HAND + side * y, w, w * 1.2, COLORS.bowWood, z]);

export const SOLDIER_PARTS = {
  // A quilted leather jerkin over the coat, open at the bottom, with a riveted shoulder strap each side.
  [PeasantPart.Jerkin]: [
    { sides: 28, folds: 14, rings: [
      [0.034, 0.18, 0.14, COLORS.leather], [0.038, 0.208, 0.17, COLORS.leather, 0, 0.06], [0.1, 0.228, 0.186, COLORS.leather, 0.003, 0.05],
      [0.17, 0.25, 0.198, COLORS.leather, 0.006, 0.05], [0.212, 0.246, 0.18, COLORS.leather, 0.003, 0.03],
      [0.256, 0.17, 0.134, COLORS.leather, -0.002],
    ] },
    ...[-1, 1].map((s) => piece(s * 0.066, 0.092, 0.024, 0.012, 0.15, 0.226, COLORS.strap)),
    ...[-1, 1].map((s) => piece(s * 0.066, 0.1, 0.01, 0.006, 0.168, 0.178, COLORS.buckle)),
  ],
  // A wide-brimmed kettle hat over a coif of mail.
  [PeasantPart.Helmet]: [
    { sides: 18, rings: [
      [0.104, 0.13, 0.15, 0x555555], [0.094, 0.238, 0.252, 0xb8b8b8], [0.1, 0.242, 0.256, WHITE], [0.122, 0.162, 0.18, WHITE],
      [0.128, 0.148, 0.166, 0xcfcfcf], [0.138, 0.148, 0.166, WHITE], [0.168, 0.126, 0.142, WHITE], [0.188, 0.078, 0.09, WHITE], [0.197, 0.024, 0.03, WHITE],
    ] },
    piece(0, 0, 0.012, 0.15, 0.13, 0.182, WHITE, 0.5),
    { sides: 18, folds: 9, rings: [
      [-0.06, 0.2, 0.15, 0x8c8c8c], [-0.072, 0.292, 0.216, 0x8c8c8c, 0, 0.06], [-0.03, 0.262, 0.194, 0x9c9c9c, 0, 0.03],
      [0.006, 0.142, 0.138, 0x9c9c9c], [0.05, 0.13, 0.12, 0x9c9c9c, -0.024], [0.09, 0.142, 0.138, 0x9c9c9c, -0.018], [0.12, 0.14, 0.15, 0x9c9c9c, -0.006],
    ] },
  ],
  // A deep pointed hood whose cape falls over the shoulders, trimmed in pale wool.
  [PeasantPart.ArcherHood]: [
    { sides: 24, folds: 8, rings: [
      [-0.08, 0.24, 0.17, COLORS.lining], [-0.104, 0.352, 0.27, 0xb9bdb5, 0, 0.13], [-0.09, 0.348, 0.264, WHITE, 0, 0.12],
      [-0.045, 0.308, 0.226, WHITE, 0, 0.06], [-0.01, 0.212, 0.176, WHITE], [0.02, 0.136, 0.138, WHITE, -0.004],
    ] },
    { sides: 16, rings: [
      [0.004, 0.13, 0.126, WHITE, -0.012], [0.05, 0.138, 0.126, WHITE, -0.024], [0.09, 0.152, 0.146, WHITE, -0.019],
      [0.126, 0.15, 0.168, WHITE, -0.005], [0.152, 0.126, 0.156, WHITE, -0.014], [0.17, 0.09, 0.124, WHITE, -0.034], [0.178, 0.05, 0.08, WHITE, -0.066],
    ] },
    // The hood's tip, hanging down behind.
    rod([0, 0.15, -0.06], [0, 0.085, -0.135], 0.04, 0.018, WHITE, 10),
    rod([0, 0.09, -0.132], [0, 0.0, -0.15], 0.019, 0.006, WHITE, 10),
  ],
  // A leather quiver across the back on a chest strap, with arrows standing out of it.
  [PeasantPart.Quiver]: [
    { sides: 10, turn: [0, 0, -0.38], at: [0, 0.12, -0.125], rings: [
      [-0.16, 0.05, 0.045, COLORS.belt], [-0.15, 0.062, 0.054, COLORS.quiver], [0.1, 0.082, 0.07, COLORS.strap],
      [0.115, 0.086, 0.074, COLORS.strap], [0.125, 0.07, 0.058, COLORS.lining],
    ] },
    ...[[-0.018, -0.01], [0.016, -0.014], [0, 0.012], [0.024, 0.01], [-0.02, 0.014]].flatMap(([x, z], i) => {
      const at = (along: number): [number, number, number] => [0.37 * along + x, 0.12 + 0.93 * along, -0.125 + z];
      const top = 0.2 + 0.012 * (i % 3);
      return [rod(at(0.1), at(top), 0.004, 0.004, COLORS.handle, 5), rod(at(top - 0.045), at(top), 0.013, 0.01, i % 2 ? COLORS.fletching : COLORS.fletchingTip, 4)];
    }),
    rod([0.105, 0.225, 0.07], [-0.096, 0.03, 0.082], 0.012, 0.012, COLORS.strap, 5),
  ],
  // A round shield with a painted face, an iron rim and a boss, strapped along the forearm.
  [PeasantPart.Shield]: [{ sides: 24, turn: [0, 0, -Math.PI / 2], at: [0, -0.07, 0.01], rings: [
    [0.034, 0.3, 0.3, COLORS.strap], [0.036, 0.35, 0.35, COLORS.iron], [0.05, 0.356, 0.356, COLORS.iron], [0.058, 0.322, 0.322, WHITE],
    [0.074, 0.17, 0.17, 0xc8c8c8], [0.077, 0.1, 0.1, COLORS.iron], [0.094, 0.082, 0.082, COLORS.iron], [0.108, 0.036, 0.036, COLORS.iron],
  ] }],
  // An ash spear with a leaf-shaped head on an iron socket.
  [PeasantPart.Spear]: [
    rod([0, HAND, -0.32], [0, HAND, 0.6], 0.0125, 0.0115, COLORS.handle, 8),
    rod([0, HAND, 0.58], [0, HAND, 0.65], 0.017, 0.011, COLORS.iron, 8),
    { sides: 4, turn: [Math.PI / 2, 0, 0], at: [0, HAND, 0.64], rings: [
      [0, 0.02, 0.016, COLORS.blade], [0.035, 0.056, 0.016, COLORS.blade], [0.07, 0.046, 0.013, COLORS.blade], [0.14, 0.004, 0.003, COLORS.blade],
    ] },
  ],
  [PeasantPart.Bow]: [
    { sides: 8, rings: [...limb(-1).reverse(), ...limb(1)] },
    { sides: 8, rings: [[HAND - 0.036, 0.038, 0.044, COLORS.belt, 0.012], [HAND + 0.036, 0.038, 0.044, COLORS.belt, 0.012]] },
    rod([0, HAND - 0.33, -0.112], [0, HAND + 0.33, -0.112], 0.0028, 0.0028, COLORS.string, 4),
  ],
} as const;
