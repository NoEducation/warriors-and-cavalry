// The gear of the Knight and the Berserker: head parts in head space, the shield in left-forearm space, weapons in arm
// space (gripped at the hand, edges down), the rest in torso space.
import type { FigureProfile, Ring } from '../figure-profile';
import { FIGURE_COLORS as COLORS, WHITE } from './figure-colors';
import { PEASANT_JOINTS } from './figure-joints';
import { PeasantPart } from './peasant-part';
import { type PartPoint, piece, rod } from './part-piece';

const HAND = PEASANT_JOINTS.hand;
/** Rings that run forward (+z) instead of up. */
const FORWARD = [Math.PI / 2, 0, 0] as const;
const HAIR = Object.freeze({ red: 0x864020, dark: 0x5e2a16, fur: 0x5a4636, furDark: 0x43342a, furPale: 0x7c6852, paint: 0x2c5a72 });

/** The knight's shield from its point up: height, breadth. */
const HEATER = [[-0.353, 0.02], [-0.32, 0.12], [-0.27, 0.215], [-0.2, 0.295], [-0.12, 0.338], [-0.03, 0.345], [-0.014, 0.335]] as const;
const heater = (thick: number, rim: number, color: number): readonly Ring[] =>
  HEATER.map(([y, d]): Ring => [y, thick * Math.min(1, 0.4 + 2 * d), d + rim, color]);

/**
 * `count` tapering locks of hair or fur, spread evenly between two turns (radians, 0 in front) round the middle. Each
 * runs from the ellipse `from` (radius x, height, radius z) to the ellipse `to`, `r` thick, some shorter than others.
 */
function locks(count: number, turns: readonly [number, number], from: PartPoint, to: PartPoint, r: number, colors: readonly [number, number]): FigureProfile[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = turns[0] + ((turns[1] - turns[0]) * i) / count;
    const at = ([x, y, z]: PartPoint, turn: number, lift: number): PartPoint => [x * Math.sin(turn), y + lift, z * Math.cos(turn)];
    return rod(at(from, angle, 0), at(to, angle + 0.12 * Math.sin(5 * i), 0.028 * Math.sin(7.3 * i)), r, 0.12 * r, colors[i % 3 === 1 ? 1 : 0], 5);
  });
}

/** A blade running forward from `z`, `long`, `broad` from edge to edge. */
function blade(z: number, long: number, broad: number): FigureProfile {
  return { sides: 8, turn: FORWARD, at: [0, HAND, z], rings: [
    [0, 0.014, broad, COLORS.blade], [0.75 * long, 0.011, 0.8 * broad, COLORS.blade], [0.92 * long, 0.008, 0.5 * broad, COLORS.blade], [long, 0.002, 0.004, COLORS.blade],
  ] };
}

export const HEAVY_PARTS = {
  // A mane of red locks, a beard tied with a brass ring, and stripes of war paint through the eyes.
  [PeasantPart.Mane]: [
    { sides: 16, rings: [
      [-0.02, 0.12, 0.08, HAIR.dark, -0.05], [0.05, 0.142, 0.118, HAIR.red, -0.034], [0.1, 0.144, 0.142, HAIR.red, -0.016],
      [0.132, 0.14, 0.152, HAIR.red, -0.003], [0.166, 0.108, 0.122, HAIR.red, -0.004], [0.182, 0.045, 0.055, HAIR.red, -0.006],
    ] },
    ...locks(13, [0.9, 5.4], [0.06, 0.108, 0.062], [0.092, -0.085, 0.108], 0.022, [HAIR.red, HAIR.dark]),
    ...locks(9, [1.3, 5], [0.03, 0.17, 0.035], [0.082, 0.05, 0.088], 0.02, [HAIR.red, HAIR.red]),
    { sides: 12, rings: [
      [-0.03, 0.05, 0.04, HAIR.dark, 0.056], [-0.01, 0.09, 0.06, HAIR.red, 0.05], [0.02, 0.114, 0.082, HAIR.red, 0.034], [0.04, 0.11, 0.074, HAIR.red, 0.028],
    ] },
    ...[-0.03, -0.012, 0.012, 0.03].map((x, k) => rod([x, 0.01, 0.07], [0.5 * x, -0.066, 0.078], 0.017, 0.009, k % 3 ? HAIR.red : HAIR.dark, 5)),
    rod([0, -0.056, 0.077], [0, -0.072, 0.079], 0.02, 0.02, COLORS.guard, 8),
    rod([0, -0.07, 0.079], [0, -0.112, 0.082], 0.016, 0.004, HAIR.dark, 5),
    ...[-1, 1].flatMap((s) => [
      rod([0, 0.056, 0.071], [s * 0.042, 0.026, 0.062], 0.009, 0.005, HAIR.red, 5),
      piece(s * 0.024, 0.0628, 0.011, 0.008, 0.064, 0.12, HAIR.paint),
    ]),
  ],
  // A shaggy pelt over the shoulders, closed by a brass clasp, with a strap across the chest.
  [PeasantPart.Mantle]: [
    { sides: 16, rings: [
      [0.16, 0.35, 0.22, HAIR.fur], [0.21, 0.366, 0.24, HAIR.fur], [0.25, 0.346, 0.22, HAIR.fur], [0.28, 0.25, 0.18, HAIR.furPale], [0.3, 0.13, 0.13, HAIR.furPale],
    ] },
    ...locks(22, [0, 6.283], [0.158, 0.225, 0.1], [0.19, 0.105, 0.134], 0.034, [HAIR.fur, HAIR.furDark]),
    ...locks(17, [0.18, 6.463], [0.1, 0.285, 0.07], [0.186, 0.19, 0.13], 0.034, [HAIR.furPale, HAIR.fur]),
    { sides: 10, turn: FORWARD, at: [0, 0.215, 0.128], rings: [[0, 0.046, 0.046, COLORS.guard], [0.022, 0.04, 0.04, COLORS.guard], [0.03, 0.014, 0.014, COLORS.guard]] },
    rod([0.1, 0.19, 0.085], [-0.092, 0.03, 0.082], 0.013, 0.013, COLORS.strap, 6),
  ],
  // A two-handed axe: a broad crescent below, a smaller one above.
  [PeasantPart.WarAxe]: [
    rod([0, HAND, -0.218], [0, HAND, 0.488], 0.017, 0.015, 0x60351d, 8),
    rod([0, HAND, -0.03], [0, HAND, 0.05], 0.02, 0.02, COLORS.belt, 8),
    rod([0, HAND, 0.352], [0, HAND, 0.444], 0.026, 0.026, COLORS.plateDark, 8),
    { sides: 12, at: [0, HAND, 0.398], rings: [
      [-0.206, 0.002, 0.13, COLORS.blade], [-0.19, 0.006, 0.225, COLORS.blade], [-0.165, 0.014, 0.24, COLORS.plateDark], [-0.1, 0.022, 0.12, COLORS.plateDark], [-0.01, 0.036, 0.08, COLORS.plateDark],
    ] },
    { sides: 12, at: [0, HAND, 0.398], rings: [
      [0.01, 0.036, 0.08, COLORS.plateDark], [0.08, 0.02, 0.085, COLORS.plateDark], [0.125, 0.012, 0.15, COLORS.blade], [0.145, 0.005, 0.145, COLORS.blade], [0.156, 0.002, 0.08, COLORS.blade],
    ] },
  ],
  [PeasantPart.Knife]: [
    rod([0, HAND, -0.045], [0, HAND, 0.055], 0.013, 0.012, COLORS.handle, 8),
    rod([0, HAND, 0.05], [0, HAND, 0.062], 0.02, 0.02, COLORS.guard, 8),
    blade(0.06, 0.19, 0.036),
  ],
  // A great helm with a brass-bound sight and breathing holes, over a cape of mail.
  [PeasantPart.KnightHelm]: [
    { sides: 18, rings: [
      [-0.026, 0.144, 0.17, COLORS.plateDark, 0.006], [-0.022, 0.16, 0.19, COLORS.plate, 0.006], [0.07, 0.164, 0.194, COLORS.guard, 0.006],
      [0.077, 0.168, 0.198, COLORS.guard, 0.006], [0.079, 0.164, 0.194, COLORS.plate, 0.006], [0.1, 0.164, 0.194, COLORS.guard, 0.006], [0.107, 0.162, 0.192, COLORS.plate, 0.005],
      [0.156, 0.142, 0.168, COLORS.plate, 0.002], [0.182, 0.106, 0.128, COLORS.plate], [0.192, 0.03, 0.036, COLORS.plate],
    ] },
    ...[-1, 1].flatMap((s) => [
      piece(s * 0.031, 0.092, 0.042, 0.018, 0.083, 0.096, COLORS.lining),
      ...[0.012, 0.03, 0.048].map((y) => piece(s * 0.03, 0.095, 0.01, 0.01, y, y + 0.008, COLORS.lining)),
    ]),
    piece(0, 0.103, 0.014, 0.01, -0.02, 0.1, COLORS.guard),
    { sides: 18, folds: 9, rings: [
      [-0.06, 0.2, 0.15, COLORS.mail], [-0.076, 0.3, 0.22, COLORS.mail, 0, 0.06], [-0.03, 0.264, 0.196, COLORS.iron, 0, 0.03], [0.006, 0.142, 0.138, COLORS.iron],
    ] },
  ],
  // A breastplate over overlapping hip plates, and a layered plate on each shoulder.
  [PeasantPart.Plate]: [
    { sides: 18, rings: [
      [-0.056, 0.25, 0.212, COLORS.plateDark], [-0.052, 0.264, 0.228, COLORS.plate], [-0.022, 0.244, 0.206, COLORS.plateDark], [-0.018, 0.25, 0.212, COLORS.plate],
      [0.01, 0.22, 0.182, COLORS.plateDark], [0.014, 0.226, 0.188, COLORS.plate], [0.034, 0.208, 0.17, COLORS.plate],
    ] },
    { sides: 18, rings: [
      [0.03, 0.216, 0.178, COLORS.belt], [0.048, 0.216, 0.178, COLORS.plate], [0.05, 0.206, 0.17, COLORS.plate], [0.13, 0.246, 0.206, COLORS.plate, 0.012],
      [0.185, 0.258, 0.212, COLORS.plate, 0.012], [0.226, 0.242, 0.182, COLORS.plate, 0.004], [0.262, 0.17, 0.136, COLORS.plate], [0.274, 0.128, 0.12, COLORS.plateDark],
    ] },
    piece(0, 0.092, 0.036, 0.008, 0.028, 0.05, COLORS.guard),
    ...[-1, 1].map((s): FigureProfile => ({ sides: 10, turn: [0, 0, s * 0.35], at: [s * 0.13, 0.248, 0], rings: [
      [-0.086, 0.098, 0.116, COLORS.plateDark], [-0.082, 0.108, 0.126, COLORS.plate], [-0.05, 0.11, 0.13, COLORS.plateDark], [-0.046, 0.12, 0.142, COLORS.plate],
      [-0.012, 0.118, 0.14, COLORS.guard], [-0.006, 0.12, 0.142, COLORS.plate], [0.022, 0.096, 0.116, COLORS.plate], [0.04, 0.03, 0.04, COLORS.plate],
    ] })),
  ],
  // An arming sword with a round pommel and a straight guard.
  [PeasantPart.Sword]: [
    rod([0, HAND, -0.05], [0, HAND, 0.06], 0.012, 0.013, COLORS.belt, 8),
    { sides: 8, turn: [0, 0, Math.PI / 2], at: [0.009, HAND, -0.062], rings: [[0, 0.03, 0.03, COLORS.guard], [0.009, 0.04, 0.04, COLORS.guard], [0.018, 0.03, 0.03, COLORS.guard]] },
    rod([0, HAND - 0.074, 0.066], [0, HAND, 0.064], 0.0085, 0.011, COLORS.guard, 6),
    rod([0, HAND, 0.064], [0, HAND + 0.074, 0.066], 0.011, 0.0085, COLORS.guard, 6),
    blade(0.066, 0.42, 0.048),
  ],
  // A shield curved to a point, bound in iron, with a brass cross on the painted face.
  [PeasantPart.HeaterShield]: [
    { sides: 16, at: [0.056, 0.1, 0], rings: heater(0.022, 0.022, COLORS.iron) },
    { sides: 16, at: [0.059, 0.1, 0], rings: heater(0.036, 0, WHITE) },
    piece(0.074, 0, 0.012, 0.03, -0.205, 0.07, COLORS.guard),
    piece(0.0735, 0, 0.01, 0.23, -0.05, -0.02, COLORS.guard),
  ],
} as const;
