// What a soldier can do at each level its realm has researched.
import { UNIT_KINDS, UnitKind, type UnitKindInfo } from './unit-kind';

/** What each level above 0 changes, over the level before it. */
const GAINS: Partial<Record<UnitKind, readonly Partial<UnitKindInfo>[]>> = {
  [UnitKind.Spearman]: [{ damage: 13 }, { hitPoints: 85 }],
  [UnitKind.Archer]: [
    { damage: 7, hitPoints: 40 },
    { damage: 8, hitPoints: 45, reach: 14, sight: 18 },
    { damage: 10, hitPoints: 55, strikeTicks: 13 },
  ],
  [UnitKind.Knight]: [{ damage: 23, hitPoints: 220 }],
};

/** The numbers of each kind at level 0, 1, 2…; made once, so looking one up allocates nothing. */
const LEVELS = new Map<UnitKind, readonly UnitKindInfo[]>(
  Object.values(UnitKind).map((kind) => {
    const levels = [UNIT_KINDS[kind]];
    for (const gain of GAINS[kind] ?? []) levels.push(Object.freeze({ ...levels[levels.length - 1], ...gain }));
    return [kind, Object.freeze(levels)];
  }),
);

/** What a soldier of `kind` at `level` costs and can do; a level past the kind's last counts as the last. */
export function unitStats(kind: UnitKind, level: number): UnitKindInfo {
  const levels = LEVELS.get(kind)!;
  return levels[Math.min(level, levels.length - 1)];
}
