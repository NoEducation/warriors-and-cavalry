// Scene colours of each player slot and of the raiders: soldiers' clothes, shields, and the banner over a building.
import { type Owner, RAIDERS } from '../sim/Owner';

/** One side's colours (sRGB hex). */
export interface SoldierPalette {
  readonly tunic: number;
  readonly helmet: number;
  /** An Archer's hood. */
  readonly hood: number;
  /** A Spearman's shield. */
  readonly shield: number;
  /** The pennant over its buildings and its home ring in a war match. */
  readonly banner: number;
}

/** Slots 0–3: blue, crimson, green and gold. Frozen; tune by editing the source. */
export const PLAYER_COLORS: readonly SoldierPalette[] = Object.freeze([
  Object.freeze({ tunic: 0x34508e, helmet: 0x8e949a, hood: 0x3f7a2c, shield: 0x2c5cb0, banner: 0x2c5cb0 }),
  Object.freeze({ tunic: 0xb02a3a, helmet: 0x8e949a, hood: 0x7a2030, shield: 0xc23a48, banner: 0xc8303e }),
  Object.freeze({ tunic: 0x3a7a3a, helmet: 0x8e949a, hood: 0x2e5e26, shield: 0x3f9a44, banner: 0x3f9a44 }),
  Object.freeze({ tunic: 0xb08a2a, helmet: 0x8e949a, hood: 0x8a6a1e, shield: 0xd4a838, banner: 0xd4a838 }),
]);

/** The raiders: rust-red tunics, dark leather helmets and hoods. */
export const RAIDER_COLORS: SoldierPalette = Object.freeze({
  tunic: 0x9c2a22,
  helmet: 0x3e2a1e,
  hood: 0x4e3320,
  shield: 0xb8382c,
  banner: 0x9c2a22,
});

/** The palette `owner`'s soldiers wear: the raiders' for `RAIDERS`, else its slot's (slot 0's for an unknown one). */
export function playerPalette(owner: Owner): SoldierPalette {
  if (owner === RAIDERS) return RAIDER_COLORS;
  return PLAYER_COLORS[owner] ?? PLAYER_COLORS[0];
}
