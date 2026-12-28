import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import { BUILD_CATEGORIES, BUILD_TOOLS, BuildCategory, categoryOf } from '../src/ui/build-tool';
import { BUILD_GROUPS, BuildGroup } from '../src/ui/build-group';
import { ObjectKind } from '../src/sim/object-kind';

/** Labels of the build tools in `category`, in bar order. */
function labelsIn(category: BuildCategory): string[] {
  return BUILD_TOOLS.filter((e) => e.category === category).map((e) => e.label(EN));
}

describe('BUILD_CATEGORIES', () => {
  it('lists the tabs Castle, Industry, Food and Town in that order', () => {
    expect(BUILD_CATEGORIES.map((c) => c.label(EN))).toEqual(['Castle', 'Industry', 'Food', 'Town']);
    expect(BUILD_CATEGORIES.map((c) => c.label(PL))).toEqual(['Zamek', 'Przemysł', 'Żywność', 'Osada']);
  });

  it('puts each building in its category', () => {
    expect(labelsIn(BuildCategory.Castle)).toEqual(['Keep', 'Thin wall', 'Low wall', 'Wall', 'Great wall', 'Gate', 'Great gate', 'Tower', 'Round tower', 'Stairs', 'Barracks', 'Siege Workshop']);
    expect(labelsIn(BuildCategory.Industry)).toEqual(['Woodcutter', 'Quarry', 'Iron mine', 'Blacksmith', 'Armourer']);
    expect(labelsIn(BuildCategory.Food)).toEqual(['Farm']);
    expect(labelsIn(BuildCategory.Town)).toEqual(['Hovel']);
  });

  it('builds the Blacksmith on F and the Armourer on M, every key still unique', () => {
    const keyOf = (kind: ObjectKind): string | undefined =>
      BUILD_TOOLS.find((e) => e.tool.type === 'build' && e.tool.kind === kind)?.key;
    expect(keyOf(ObjectKind.Blacksmith)).toBe('KeyF');
    expect(keyOf(ObjectKind.Armourer)).toBe('KeyM');
    const keys = BUILD_TOOLS.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    const pl = BUILD_TOOLS.filter((e) => e.category === BuildCategory.Industry).map((e) => e.label(PL));
    expect(pl.slice(-2)).toEqual(['Kuźnia', 'Płatnerz']);
  });

  it('groups the walls, gates, towers and military buildings of the Castle tab, and nothing else', () => {
    const grouped = (group: BuildGroup | undefined): string[] =>
      BUILD_TOOLS.filter((e) => e.group === group && e.category === BuildCategory.Castle).map((e) => e.label(EN));
    expect(grouped(BuildGroup.Walls)).toEqual(['Thin wall', 'Low wall', 'Wall', 'Great wall']);
    expect(grouped(BuildGroup.Gates)).toEqual(['Gate', 'Great gate']);
    expect(grouped(BuildGroup.Towers)).toEqual(['Tower', 'Round tower', 'Stairs']);
    expect(grouped(BuildGroup.Military)).toEqual(['Barracks', 'Siege Workshop']);
    expect(grouped(undefined)).toEqual(['Keep']);
    expect(BUILD_TOOLS.every((e) => e.group === undefined || e.category === BuildCategory.Castle)).toBe(true);
    expect(Object.values(BUILD_GROUPS).map((g) => g.label(PL))).toEqual(['Mury', 'Bramy', 'Wieże', 'Wojsko']);
  });

  it('gives every building a category and Demolish none', () => {
    for (const entry of BUILD_TOOLS) {
      if (entry.tool.type === 'build') expect(entry.category).toBeDefined();
      else expect(entry.category).toBeUndefined();
    }
  });
});

describe('categoryOf', () => {
  it('names the category of a building tool, and null for Demolish or no tool', () => {
    expect(categoryOf({ type: 'build', kind: ObjectKind.Gate })).toBe(BuildCategory.Castle);
    expect(categoryOf({ type: 'build', kind: ObjectKind.WheatFarm })).toBe(BuildCategory.Food);
    expect(categoryOf({ type: 'demolish' })).toBeNull();
    expect(categoryOf(null)).toBeNull();
  });
});
