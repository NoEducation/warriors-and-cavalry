import type { FigureProfile } from './figure-profile';

/** Each part is one instanced mesh for all peasants; the number is only an id. */
export const PeasantPart = {
  Leg: 0,
  Arm: 1,
  Torso: 2,
  Head: 3,
  Hat: 4,
  Hood: 5,
  LogBundle: 6,
  StoneBundle: 7,
  SackBundle: 8,
  Axe: 9,
  Pick: 10,
  Hoe: 11,
  Spear: 12,
  Bow: 13,
  Helmet: 14,
  OreBundle: 15,
  ArcherHood: 16,
  Quiver: 17,
  Shield: 18,
  SwordBundle: 19,
  ArmourBundle: 20,
  KnightHelm: 21,
  Sword: 22,
  HeaterShield: 23,
  Plate: 24,
  Knife: 25,
  WarAxe: 26,
  Mane: 27,
  Mantle: 28,
} as const;
export type PeasantPart = (typeof PeasantPart)[keyof typeof PeasantPart];

/**
 * Joint positions in figure space (feet at y = 0, facing +z, x to the figure's left): hip and shoulder heights and
 * their sideways offsets, the waist and neck heights, and the hand's height below the shoulder along the arm.
 */
export const PEASANT_JOINTS = Object.freeze({
  hip: 0.3,
  hipSide: 0.054,
  waist: 0.3,
  shoulder: 0.58,
  shoulderSide: 0.137,
  neck: 0.6,
  hand: -0.27,
});

/** One box of a part, centred on (cx, cz), from y0 to y1; `taper` scales its top face (1 for a plain box). */
export interface PartPiece {
  readonly cx: number;
  readonly cz: number;
  readonly w: number;
  readonly d: number;
  readonly y0: number;
  readonly y1: number;
  readonly color: number;
  readonly taper: number;
}

/** White parts take their colour from the instance (tunic, headwear). */
const WHITE = 0xffffff;
const SKIN = 0xc89c7a;
const COLORS = Object.freeze({
  hose: 0x5a4632,
  shoe: 0x2e2218,
  sleeve: 0x9c8c70,
  belt: 0x4a3420,
  eyes: 0x2a1c14,
  hair: 0x5b3a1e,
  log: 0x6b4a2b,
  logEnd: 0xc9a46a,
  stone: 0x9a9a94,
  strap: 0x6e5236,
  sack: 0x9e8a62,
  handle: 0x7a5530,
  iron: 0x6d7378,
  blade: 0xa7acb0,
  bowWood: 0x5a3a1e,
  string: 0xd8d0b8,
  ore: 0x34302f,
  quiver: 0x6b4426,
  fletching: 0xe8e2d0,
  fletchingTip: 0xb8322a,
  plate: 0x9aa1a7,
  plateDark: 0x5c6267,
  guard: 0xb08a3a,
});

function piece(cx: number, cz: number, w: number, d: number, y0: number, y1: number, color: number, taper = 1): PartPiece {
  return { cx, cz, w, d, y0, y1, color, taper };
}

const HAND = PEASANT_JOINTS.hand;

/** Joint-local pieces facing +z. Profiles use height, width, depth, colour and optional forward offset. */
export const PEASANT_PART_PIECES: Readonly<Record<PeasantPart, readonly (PartPiece | FigureProfile)[]>> = Object.freeze({
  [PeasantPart.Leg]: [{ sides: 6, rings: [
    [-0.3, 0.092, 0.165, COLORS.shoe, 0.026], [-0.267, 0.09, 0.155, 0x54382a, 0.026],
    [-0.237, 0.071, 0.086, 0x54382a], [-0.155, 0.096, 0.105, 0x805438, 0.006],
    [-0.139, 0.098, 0.108, COLORS.hose, 0.009], [0, 0.112, 0.135, COLORS.hose],
  ] }],
  [PeasantPart.Arm]: [{ sides: 6, rings: [
    [-0.294, 0.048, 0.06, SKIN, 0.01], [-0.26, 0.072, 0.085, SKIN, 0.012],
    [-0.231, 0.057, 0.067, COLORS.belt], [-0.147, 0.078, 0.084, COLORS.sleeve, -0.024],
    [-0.047, 0.099, 0.118, COLORS.sleeve], [0, 0.065, 0.082, COLORS.sleeve],
  ] }],
  [PeasantPart.Torso]: [{ sides: 6, rings: [
    [-0.045, 0.268, 0.205, WHITE], [0.062, 0.211, 0.165, COLORS.belt],
    [0.093, 0.21, 0.164, WHITE], [0.219, 0.26, 0.197, WHITE, 0.005],
    [0.27, 0.262, 0.159, WHITE], [0.3, 0.112, 0.108, WHITE],
  ] }],
  [PeasantPart.Head]: [
    { sides: 6, rings: [
      [0, 0.084, 0.086, SKIN], [0.033, 0.091, 0.127, SKIN, 0.021],
      [0.09, 0.137, 0.159, SKIN, 0.012],
      [0.156, 0.131, 0.152, COLORS.hair],
    ] },
    ...[-0.026, 0.026].map((x) => piece(x, 0.076, 0.019, 0.012, 0.084, 0.096, COLORS.eyes)),
  ],
  [PeasantPart.Hat]: [{ sides: 8, rings: [
    [0.121, 0.285, 0.29, WHITE], [0.139, 0.164, 0.175, COLORS.strap],
    [0.157, 0.161, 0.17, WHITE], [0.21, 0.093, 0.106, WHITE],
  ] }],
  [PeasantPart.Hood]: [{ sides: 8, rings: [
    [-0.036, 0.298, 0.217, WHITE], [0.035, 0.17, 0.145, WHITE, -0.023],
    [0.134, 0.178, 0.195, WHITE, -0.016], [0.194, 0.081, 0.102, WHITE, -0.031],
  ] }],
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
  [PeasantPart.Spear]: [
    piece(0, 0.2, 0.025, 0.9, HAND - 0.012, HAND + 0.012, COLORS.handle),
    piece(0, 0.69, 0.035, 0.1, HAND - 0.02, HAND + 0.02, COLORS.blade),
  ],
  [PeasantPart.Knife]: [
    piece(0, 0.03, 0.03, 0.08, HAND - 0.015, HAND + 0.015, COLORS.handle),
    piece(0, 0.16, 0.045, 0.18, HAND - 0.01, HAND + 0.01, COLORS.blade),
  ],
  // Curved limbs meet the string behind the grip.
  [PeasantPart.Bow]: [
    { sides: 4, rings: [
      [HAND - 0.297, 0.018, 0.023, COLORS.bowWood, -0.107],
      [HAND - 0.19, 0.028, 0.034, COLORS.bowWood, -0.026],
      [HAND - 0.04, 0.035, 0.04, COLORS.guard, 0.012],
      [HAND + 0.04, 0.035, 0.04, COLORS.bowWood, 0.012],
      [HAND + 0.19, 0.028, 0.034, COLORS.bowWood, -0.026],
      [HAND + 0.297, 0.018, 0.023, COLORS.bowWood, -0.107],
    ] },
    piece(0, -0.107, 0.005, 0.005, HAND - 0.297, HAND + 0.297, COLORS.string),
  ],
  // A pointed hood with a short cape in the side's archer colour.
  [PeasantPart.ArcherHood]: [{ sides: 6, rings: [
    [-0.074, 0.365, 0.27, 0xb9bdb5, -0.013], [-0.055, 0.36, 0.264, WHITE, -0.012],
    [0.028, 0.188, 0.193, WHITE, -0.009], [0.066, 0.178, 0.158, WHITE, -0.026],
    [0.146, 0.196, 0.241, WHITE, -0.009], [0.223, 0.04, 0.061, WHITE, -0.077],
  ] }],
  // A quiver slung across the back (torso space: -z is the back), arrows with red-tipped white fletching above it.
  [PeasantPart.Quiver]: [
    piece(0.07, -0.13, 0.09, 0.08, 0.02, 0.32, COLORS.quiver, 0.9),
    piece(0.07, -0.13, 0.07, 0.06, 0.32, 0.4, COLORS.fletching),
    piece(0.07, -0.13, 0.075, 0.065, 0.4, 0.43, COLORS.fletchingTip),
    piece(0, -0.093, 0.217, 0.02, 0.18, 0.22, COLORS.strap),
  ],
  // A round-topped shield on the outside of the left arm, in the side's colour, with an iron boss and rim.
  [PeasantPart.Shield]: [{ sides: 8, sideways: true, rings: [
    [0.039, 0.356, 0.356, COLORS.iron], [0.071, 0.356, 0.356, COLORS.iron],
    [0.075, 0.309, 0.309, WHITE], [0.085, 0.102, 0.102, COLORS.iron],
    [0.11, 0.049, 0.049, COLORS.iron],
  ] }],
  [PeasantPart.Helmet]: [
    { sides: 8, rings: [
      [0.106, 0.231, 0.247, 0x777777], [0.121, 0.18, 0.194, WHITE],
      [0.167, 0.152, 0.169, WHITE], [0.204, 0.047, 0.056, WHITE],
    ] },
    piece(0, 0.092, 0.018, 0.022, 0.055, 0.133, WHITE),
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
    ...[-0.137, 0.137].map((offset): FigureProfile => ({ sides: 4, offset, rings: [
      [0.225, 0.193, 0.227, COLORS.plateDark], [0.275, 0.177, 0.215, COLORS.plate],
      [0.311, 0.093, 0.125, COLORS.plate],
    ] })),
  ],
  // An arming sword held point-forward: grip, gold cross-guard, steel blade.
  [PeasantPart.Sword]: [
    piece(0, 0.03, 0.03, 0.08, HAND - 0.015, HAND + 0.015, COLORS.handle),
    piece(0, 0.075, 0.14, 0.02, HAND - 0.015, HAND + 0.015, COLORS.guard),
    piece(0, 0.28, 0.04, 0.4, HAND - 0.01, HAND + 0.01, COLORS.blade),
  ],
  // A heater shield on the outside of the left arm, in the side's colour, pointed at the bottom, with an iron rim.
  [PeasantPart.HeaterShield]: [
    { sides: 4, rings: [
      [-0.353, 0.04, 0.026, WHITE], [-0.245, 0.04, 0.35, WHITE],
      [-0.032, 0.04, 0.39, COLORS.iron], [-0.012, 0.04, 0.39, COLORS.iron],
    ], offset: 0.059 },
    piece(0.074, 0, 0.012, 0.035, -0.325, -0.036, COLORS.guard),
    piece(0.075, 0, 0.014, 0.21, -0.153, -0.12, COLORS.guard),
  ],
});
