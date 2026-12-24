// What each soldier wears and carries, by its kind and level: every improvement research makes shows on the figure.
import { UnitKind } from '../sim/unit-kind';
import { PeasantPart } from './peasant-parts';
import type { SoldierPalette } from './player-colors';

/** The figure's joint a piece of gear hangs on (a name in `PeasantPartMatrices`). */
export type GearJoint = 'head' | 'torso' | 'leftForearm' | 'tool';

/** One piece of gear; `tint` names the owner's colour its white parts take. */
export interface Gear {
  readonly part: PeasantPart;
  readonly at: GearJoint;
  readonly tint?: keyof SoldierPalette;
}

const gear = (part: PeasantPart, at: GearJoint, tint?: keyof SoldierPalette): Gear => ({ part, at, tint });

const HOOD = gear(PeasantPart.ArcherHood, 'head', 'hood');
const KETTLE_HAT = gear(PeasantPart.Helmet, 'head', 'helmet');
const ROUND_SHIELD = gear(PeasantPart.Shield, 'leftForearm', 'shield');
const FULL_QUIVER = gear(PeasantPart.FullQuiver, 'torso');
const LONGBOW = gear(PeasantPart.Longbow, 'tool');
const GAMBESON = gear(PeasantPart.Gambeson, 'torso', 'tunic');
const WINGED_SPEAR = gear(PeasantPart.WingedSpear, 'tool');
const KNIGHT: readonly Gear[] = [
  gear(PeasantPart.Plate, 'torso'), gear(PeasantPart.KnightHelm, 'head'), gear(PeasantPart.HeaterShield, 'leftForearm', 'shield'),
];
const KNIGHT_COLOURS: readonly Gear[] = [gear(PeasantPart.Crest, 'head', 'banner'), gear(PeasantPart.Surcoat, 'torso', 'tunic')];
const SWORD = gear(PeasantPart.Sword, 'tool');

/** Each kind's gear at each level, from level 0. */
const OUTFITS: ReadonlyMap<UnitKind, readonly (readonly Gear[])[]> = new Map([
  [UnitKind.Spearman, [
    [KETTLE_HAT, gear(PeasantPart.Jerkin, 'torso'), ROUND_SHIELD, gear(PeasantPart.Spear, 'tool')],
    [KETTLE_HAT, gear(PeasantPart.Jerkin, 'torso'), ROUND_SHIELD, WINGED_SPEAR],
    [KETTLE_HAT, gear(PeasantPart.Hauberk, 'torso'), ROUND_SHIELD, WINGED_SPEAR],
  ]],
  [UnitKind.Archer, [
    [HOOD, gear(PeasantPart.Quiver, 'torso'), gear(PeasantPart.Bow, 'tool')],
    [HOOD, FULL_QUIVER, gear(PeasantPart.Bow, 'tool')],
    [HOOD, FULL_QUIVER, LONGBOW],
    [gear(PeasantPart.FeatheredCap, 'head', 'hood'), GAMBESON, FULL_QUIVER, LONGBOW],
  ]],
  [UnitKind.Berserker, [[gear(PeasantPart.Mane, 'head'), gear(PeasantPart.Mantle, 'torso'), gear(PeasantPart.WarAxe, 'tool')]]],
  [UnitKind.Knight, [[...KNIGHT, SWORD], [...KNIGHT, ...KNIGHT_COLOURS, SWORD]]],
  [UnitKind.Crossbowman, [[KETTLE_HAT, GAMBESON, gear(PeasantPart.Pavise, 'torso', 'shield'), gear(PeasantPart.Crossbow, 'tool')]]],
  [UnitKind.MountedKnight, [[...KNIGHT, ...KNIGHT_COLOURS, gear(PeasantPart.Lance, 'tool'), gear(PeasantPart.Pennon, 'tool', 'banner')]]],
]);

/** The gear of a soldier of `kind` at `level` (the best there is, past the last); none for siege engines. */
export function outfit(kind: UnitKind, level: number): readonly Gear[] {
  const levels = OUTFITS.get(kind);
  return levels ? levels[Math.min(level, levels.length - 1)] : [];
}
