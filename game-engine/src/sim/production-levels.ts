// What a working building produces at each level its realm has researched.
import { OBJECT_KINDS, ObjectKind, type ProductionInfo } from './object-kind';

/** What each level above 0 changes, over the level before it. */
const GAINS: Partial<Record<ObjectKind, readonly Partial<ProductionInfo>[]>> = {
  [ObjectKind.WoodcutterHut]: [{ yield: 4 }, { yield: 5 }],
  [ObjectKind.WheatFarm]: [{ yield: 3 }, { yield: 4 }],
  [ObjectKind.Quarry]: [{ yield: 8 }, { yield: 10 }],
  [ObjectKind.IronMine]: [{ yield: 4 }],
  [ObjectKind.Blacksmith]: [{ cycleTicks: 225 }],
  [ObjectKind.Armourer]: [{ cycleTicks: 300 }],
};

/** The production of each producing kind at level 0, 1, 2…; made once, so looking one up allocates nothing. */
const LEVELS = new Map<ObjectKind, readonly ProductionInfo[]>(
  Object.values(ObjectKind).flatMap((kind) => {
    const { production } = OBJECT_KINDS[kind];
    if (!production) return [];
    const levels = [production];
    for (const gain of GAINS[kind] ?? []) levels.push(Object.freeze({ ...levels[levels.length - 1], ...gain }));
    return [[kind, Object.freeze(levels)] as const];
  }),
);

/** What a building of `kind` produces at `level` (its last level at most); null for one that produces nothing. */
export function productionAt(kind: ObjectKind, level = 0): ProductionInfo | null {
  const levels = LEVELS.get(kind);
  return levels ? levels[Math.min(level, levels.length - 1)] : null;
}
