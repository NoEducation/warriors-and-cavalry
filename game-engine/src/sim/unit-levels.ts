// What a soldier can do at each level its realm has researched.
import { ARMY_SKILL_LEVELS, type ArmySkills, NO_SKILLS, skilled } from './army-skills';
import type { StepPace } from './step-walker';
import { isSiege, UNIT_KINDS, UnitKind, type UnitKindInfo } from './unit-kind';

/** A siege engine pushed by four instead of two: a third faster. */
const FULL_CREW_PACE: StepPace = Object.freeze({ straightStepTicks: 3, diagonalStepTicks: 4 });

/** What each level above 0 changes, over the level before it. */
const GAINS: Partial<Record<UnitKind, readonly Partial<UnitKindInfo>[]>> = {
  [UnitKind.Spearman]: [{ damage: 13 }, { hitPoints: 85 }],
  [UnitKind.Archer]: [
    { damage: 7, hitPoints: 40 },
    { damage: 8, hitPoints: 45, reach: 14, sight: 18 },
    { damage: 10, hitPoints: 55, strikeTicks: 13 },
  ],
  [UnitKind.Knight]: [{ damage: 23, hitPoints: 220 }],
  [UnitKind.LightCavalry]: [{ damage: 18, hitPoints: 125 }],
  [UnitKind.Catapult]: [{ crew: 4, strikeTicks: 28, pace: FULL_CREW_PACE }],
  [UnitKind.BatteringRam]: [{ crew: 4, strikeTicks: 14, pace: FULL_CREW_PACE }, { shotsPerHitPoint: 3 }],
};

/** The numbers of each kind at level 0, 1, 2…; made once, so looking one up allocates nothing. */
const LEVELS = new Map<UnitKind, readonly UnitKindInfo[]>(
  Object.values(UnitKind).map((kind) => {
    const levels = [UNIT_KINDS[kind]];
    for (const gain of GAINS[kind] ?? []) levels.push(Object.freeze({ ...levels[levels.length - 1], ...gain }));
    return [kind, Object.freeze(levels)];
  }),
);

const SKILLS = Array.from({ length: ARMY_SKILL_LEVELS + 1 }, (_, i) => i);

/** Each level's numbers with every mix of army skills, by toughness and then arms. */
const SKILLED = new Map<UnitKindInfo, readonly (readonly UnitKindInfo[])[]>(
  [...LEVELS.values()].flat().map((info) => [
    info,
    SKILLS.map((toughness) => SKILLS.map((arms) =>
      Object.freeze({ ...info, hitPoints: skilled(info.hitPoints, toughness), damage: skilled(info.damage, arms) }))),
  ]),
);

/**
 * What a soldier of `kind` at `level` costs and can do in an army with `skills`; a level past the kind's last counts as
 * the last. Siege engines learn nothing
 * from the army's skills.
 */
export function unitStats(kind: UnitKind, level: number, skills: ArmySkills = NO_SKILLS): UnitKindInfo {
  const levels = LEVELS.get(kind)!;
  const own = levels[Math.min(level, levels.length - 1)];
  return isSiege(kind) ? own : SKILLED.get(own)![skills.toughness][skills.arms];
}
