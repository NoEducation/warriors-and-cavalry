// The loads peasants carry on their backs, in torso space: logs, baskets of stone and ore, a sack, swords and armour.
import type { FigureProfile } from '../figure-profile';
import { FIGURE_COLORS as COLORS } from './figure-colors';
import { PeasantPart } from './peasant-part';
import { rod } from './part-piece';

/** A log across the back at (y, z), `half` its length, with pale sawn ends. */
function log(y: number, z: number, half: number, radius: number, shift: number): FigureProfile[] {
  return [
    rod([shift - half, y, z], [shift + half, y, z], radius, radius * 0.94, COLORS.log, 10),
    rod([shift - half - 0.003, y, z], [shift + half + 0.003, y, z], radius * 0.82, radius * 0.78, COLORS.logEnd, 10),
  ];
}

/** An uneven lump of rock about `r` in radius, turned by `turn`. */
function lump(x: number, y: number, z: number, r: number, color: number, turn: number): FigureProfile {
  return { sides: 6, turn: [turn, 2 * turn, 0.6 * turn], at: [x, y, z], rings: [
    [-0.8 * r, r, 0.8 * r, color], [-0.25 * r, 2 * r, 1.7 * r, color], [0.45 * r, 1.7 * r, 1.5 * r, color, 0.1 * r], [0.85 * r, 0.7 * r, 0.6 * r, color],
  ] };
}

/** A woven basket heaped with lumps in `colors`. */
function basket(colors: readonly [number, number]): FigureProfile[] {
  const heap = [[-0.05, 0.225, -0.185, 0.045], [0.048, 0.225, -0.18, 0.047], [0, 0.23, -0.215, 0.042], [0.004, 0.262, -0.178, 0.044]] as const;
  return [
    { sides: 20, folds: 10, at: [0, 0, -0.18], rings: [
      [0.02, 0.12, 0.1, COLORS.strap], [0.03, 0.14, 0.12, COLORS.handle, 0, 0.06], [0.08, 0.16, 0.136, COLORS.strap, 0, 0.06], [0.1, 0.166, 0.14, COLORS.handle, 0, 0.06],
      [0.15, 0.182, 0.15, COLORS.strap, 0, 0.06], [0.17, 0.188, 0.154, COLORS.handle, 0, 0.06], [0.2, 0.196, 0.16, COLORS.sack], [0.216, 0.2, 0.164, COLORS.sack], [0.22, 0.17, 0.134, COLORS.lining],
    ] },
    ...heap.map(([x, y, z, r], i) => lump(x, y, z, r, colors[i % 2], 0.5 + 0.9 * i)),
  ];
}

/** A finished sword hanging point down at (x, z), leaning sideways by `lean`. */
function hungSword(x: number, z: number, lean: number): FigureProfile[] {
  const at = (y: number): [number, number, number] => [x + lean * (y - 0.2), y, z];
  return [
    { sides: 6, turn: [0, 0, -Math.atan(lean)], at: at(0), rings: [[-0.03, 0.004, 0.004, COLORS.blade], [0.02, 0.034, 0.012, COLORS.blade], [0.3, 0.042, 0.014, COLORS.blade], [0.31, 0.042, 0.014, COLORS.blade]] },
    rod([at(0.31)[0] - 0.05, 0.31, z], [at(0.31)[0] + 0.05, 0.31, z], 0.009, 0.009, COLORS.guard, 6),
    rod(at(0.31), at(0.4), 0.011, 0.011, COLORS.belt, 6),
    rod(at(0.395), at(0.42), 0.017, 0.013, COLORS.guard, 6),
  ];
}

export const BUNDLE_PARTS = {
  [PeasantPart.LogBundle]: [
    ...log(0.15, -0.14, 0.18, 0.038, 0.01), ...log(0.16, -0.213, 0.165, 0.035, -0.012), ...log(0.224, -0.172, 0.19, 0.037, -0.006), ...log(0.292, -0.15, 0.16, 0.032, 0.014),
    ...[-0.09, 0.09].flatMap((x) => [
      rod([x, 0.105, -0.15], [x, 0.15, -0.256], 0.008, 0.008, COLORS.sack, 5), rod([x, 0.15, -0.256], [x, 0.325, -0.17], 0.008, 0.008, COLORS.sack, 5),
    ]),
  ],
  [PeasantPart.StoneBundle]: basket([COLORS.stone, 0x85857e]),
  [PeasantPart.OreBundle]: basket([COLORS.ore, 0x6a4030]),
  // A full sack, creased where its neck is tied.
  [PeasantPart.SackBundle]: [{ sides: 20, folds: 5, at: [0, 0, -0.19], rings: [
    [0.03, 0.11, 0.09, COLORS.sack], [0.045, 0.18, 0.15, COLORS.sack, 0, 0.03], [0.12, 0.226, 0.18, COLORS.sack, -0.004, 0.03], [0.2, 0.212, 0.17, COLORS.sack, 0, 0.05],
    [0.27, 0.15, 0.12, COLORS.sack, 0.006, 0.14], [0.305, 0.07, 0.06, COLORS.strap, 0.01], [0.32, 0.07, 0.06, COLORS.sack, 0.01], [0.355, 0.12, 0.1, COLORS.sack, 0.01, 0.3], [0.35, 0.06, 0.05, COLORS.lining, 0.01],
  ] }],
  // Three swords in a strapped cloth.
  [PeasantPart.SwordBundle]: [
    ...hungSword(-0.045, -0.13, -0.18), ...hungSword(0.045, -0.13, 0.18), ...hungSword(0, -0.155, 0),
    { sides: 16, folds: 4, at: [0, 0, -0.143], rings: [
      [0.08, 0.12, 0.07, COLORS.sack, 0, 0.1], [0.14, 0.142, 0.08, COLORS.strap], [0.16, 0.144, 0.082, COLORS.sack], [0.22, 0.15, 0.08, COLORS.strap], [0.24, 0.15, 0.08, COLORS.sack], [0.27, 0.16, 0.076, COLORS.sack, 0, 0.12],
    ] },
  ],
  // A breastplate with its shoulder plates, roped to the back.
  [PeasantPart.ArmourBundle]: [
    { sides: 18, at: [0, 0, -0.178], rings: [
      [0.06, 0.18, 0.13, COLORS.plateDark], [0.066, 0.196, 0.146, COLORS.plate], [0.1, 0.18, 0.136, COLORS.plate], [0.19, 0.226, 0.172, COLORS.plate, -0.008], [0.25, 0.22, 0.156, COLORS.plate, -0.004],
      [0.292, 0.15, 0.11, COLORS.plateDark], [0.3, 0.12, 0.09, COLORS.lining],
    ] },
    ...[-1, 1].map((s): FigureProfile => ({ sides: 12, turn: [0, 0, s * 0.5], at: [s * 0.115, 0.25, -0.178], rings: [
      [-0.06, 0.08, 0.1, COLORS.plateDark], [-0.055, 0.092, 0.112, COLORS.iron], [0, 0.09, 0.11, COLORS.iron], [0.03, 0.03, 0.04, COLORS.iron],
    ] })),
    rod([-0.112, 0.21, -0.25], [0.1, 0.09, -0.253], 0.007, 0.007, COLORS.sack, 5), rod([0.112, 0.21, -0.25], [-0.1, 0.09, -0.253], 0.007, 0.007, COLORS.sack, 5),
  ],
} as const;
