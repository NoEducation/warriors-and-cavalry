// What each soldier wears and carries, by its kind and level: every improvement research makes shows on the figure.
import { type ArmySkills } from '../sim/army-skills';
import { UnitKind } from '../sim/unit-kind';
import { PeasantPart } from './peasant-parts';
import type { SoldierPalette } from './player-colors';

/**
 * The figure's joint a piece of gear hangs on (a name in `PeasantPartMatrices`), or a moving piece of a shooter's
 * weapon that `ShotPlacer` places: the arrow or bolt, and a crossbow's string.
 */
export type GearJoint = 'head' | 'torso' | 'leftForearm' | 'tool' | 'shot' | 'string';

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
const ARROW = gear(PeasantPart.Arrow, 'shot');
const GAMBESON = gear(PeasantPart.Gambeson, 'torso', 'tunic');
const WINGED_SPEAR = gear(PeasantPart.WingedSpear, 'tool');
const KNIGHT: readonly Gear[] = [
  gear(PeasantPart.Plate, 'torso'), gear(PeasantPart.KnightHelm, 'head'), gear(PeasantPart.HeaterShield, 'leftForearm', 'shield'),
];
const KNIGHT_COLOURS: readonly Gear[] = [gear(PeasantPart.Crest, 'head', 'banner'), gear(PeasantPart.Surcoat, 'torso', 'tunic')];
const CAPE = gear(PeasantPart.Cape, 'torso', 'tunic');
const JERKIN = gear(PeasantPart.Jerkin, 'torso');
const SWORD = gear(PeasantPart.Sword, 'tool');

/** Each kind's gear at each level, from level 0. */
const OUTFITS: ReadonlyMap<UnitKind, readonly (readonly Gear[])[]> = new Map([
  [UnitKind.Spearman, [
    [KETTLE_HAT, JERKIN, ROUND_SHIELD, gear(PeasantPart.Spear, 'tool')],
    [KETTLE_HAT, JERKIN, ROUND_SHIELD, WINGED_SPEAR],
    [KETTLE_HAT, gear(PeasantPart.Hauberk, 'torso'), ROUND_SHIELD, WINGED_SPEAR],
  ]],
  [UnitKind.Archer, [
    [HOOD, gear(PeasantPart.Quiver, 'torso'), gear(PeasantPart.Bow, 'tool'), ARROW],
    [HOOD, FULL_QUIVER, gear(PeasantPart.Bow, 'tool'), ARROW],
    [HOOD, FULL_QUIVER, LONGBOW, ARROW],
    [gear(PeasantPart.FeatheredCap, 'head', 'hood'), GAMBESON, FULL_QUIVER, LONGBOW, ARROW],
  ]],
  [UnitKind.Berserker, [[gear(PeasantPart.Mane, 'head'), gear(PeasantPart.Mantle, 'torso'), gear(PeasantPart.WarAxe, 'tool')]]],
  [UnitKind.Knight, [[...KNIGHT, SWORD], [...KNIGHT, ...KNIGHT_COLOURS, SWORD]]],
  [UnitKind.LightCavalry, [
    [KETTLE_HAT, JERKIN, CAPE, ROUND_SHIELD, gear(PeasantPart.Spear, 'tool')],
    [KETTLE_HAT, gear(PeasantPart.Hauberk, 'torso'), CAPE, ROUND_SHIELD, WINGED_SPEAR],
  ]],
  [UnitKind.Crossbowman, [[
    KETTLE_HAT, GAMBESON, gear(PeasantPart.Pavise, 'torso', 'shield'),
    gear(PeasantPart.Crossbow, 'tool'), gear(PeasantPart.CrossbowString, 'string'), gear(PeasantPart.Bolt, 'shot'),
  ]]],
  // The people who work a siege engine (`SiegeCrew`): no weapons.
  [UnitKind.Catapult, [[HOOD, JERKIN]]],
  [UnitKind.BatteringRam, [[KETTLE_HAT, JERKIN]]],
  [UnitKind.MountedKnight, [[...KNIGHT, ...KNIGHT_COLOURS, gear(PeasantPart.Lance, 'tool'), gear(PeasantPart.Pennon, 'tool', 'banner')]]],
]);

const POUCH = gear(PeasantPart.WhetstonePouch, 'torso');
/** What each level of a skill adds for every soldier of the army, by skill and level. */
const TOUGHNESS: readonly (readonly Gear[])[] = [[], [gear(PeasantPart.PaddedCollar, 'torso')], [gear(PeasantPart.PaddedCollar, 'torso'), gear(PeasantPart.SteelShoulders, 'torso')]];
const ARMS: readonly (readonly Gear[])[] = [[], [POUCH], [POUCH, gear(PeasantPart.Sash, 'torso', 'banner')]];
/** Every mix of the two, made once: drawing a soldier allocates nothing. */
const ARMY_GEAR = TOUGHNESS.map((tough) => ARMS.map((arms): readonly Gear[] => [...tough, ...arms]));

/** The gear every soldier of an army with `skills` wears over its own outfit. */
export function armyGear({ toughness, arms }: ArmySkills): readonly Gear[] {
  return ARMY_GEAR[toughness][arms];
}

/** The gear of a soldier of `kind` at `level` (the best there is, past the last), or of a siege engine's crew. */
export function outfit(kind: UnitKind, level: number): readonly Gear[] {
  const levels = OUTFITS.get(kind);
  return levels ? levels[Math.min(level, levels.length - 1)] : [];
}
