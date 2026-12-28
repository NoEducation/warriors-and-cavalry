// The tools a player can pick, the build bar's in bar order, and the category tabs those are grouped under.
import { ObjectKind } from '../sim/object-kind';
import type { TextPick } from '../i18n/messages';
import { BuildGroup } from './build-group';
import type { IconName } from './icons';

/** What a click on the map does: place a building of `kind`, demolish, or nothing (null). */
export type BuildTool = { readonly type: 'build'; readonly kind: ObjectKind } | { readonly type: 'demolish' } | null;

/** The build bar's category tabs. */
export const BuildCategory = {
  Castle: 'castle',
  Industry: 'industry',
  Food: 'food',
  Town: 'town',
} as const;
export type BuildCategory = (typeof BuildCategory)[keyof typeof BuildCategory];

/** One category tab: its id, label and icon. */
export interface BuildCategoryEntry {
  readonly id: BuildCategory;
  readonly label: TextPick;
  readonly icon: IconName;
}

/** One tool: its label, keyboard key (`KeyboardEvent.code`), tool, icon and, for buildings, its category and its group, if any. */
export interface BuildToolEntry {
  readonly label: TextPick;
  readonly key: string;
  readonly tool: Exclude<BuildTool, null>;
  readonly icon: IconName;
  readonly category?: BuildCategory;
  readonly group?: BuildGroup;
}

/** The category tabs, in tab order. */
export const BUILD_CATEGORIES: readonly BuildCategoryEntry[] = Object.freeze([
  { id: BuildCategory.Castle, label: (m) => m.build.categories.castle, icon: 'castle' },
  { id: BuildCategory.Industry, label: (m) => m.build.categories.industry, icon: 'industry' },
  { id: BuildCategory.Food, label: (m) => m.build.categories.food, icon: 'farmTab' },
  { id: BuildCategory.Town, label: (m) => m.build.categories.town, icon: 'town' },
]);

/** Demolish: chosen from the action menu, so it has no category and no button on the build bar. */
export const DEMOLISH_TOOL: BuildToolEntry = Object.freeze<BuildToolEntry>({
  label: (m) => m.build.tools.demolish, icon: 'demolish', key: 'KeyX', tool: { type: 'demolish' },
});

/** Every tool with a key: the build bar's buildings, then Demolish. */
export const BUILD_TOOLS: readonly BuildToolEntry[] = Object.freeze([
  {
    label: (m) => m.build.tools.keep,
    icon: 'keep',
    key: 'Digit1',
    tool: { type: 'build', kind: ObjectKind.Keep },
    category: BuildCategory.Castle,
  },
  {
    label: (m) => m.build.tools.hovel,
    icon: 'hovel',
    key: 'Digit2',
    tool: { type: 'build', kind: ObjectKind.Hovel },
    category: BuildCategory.Town,
  },
  {
    label: (m) => m.build.tools.woodcutter,
    icon: 'woodcutter',
    key: 'Digit3',
    tool: { type: 'build', kind: ObjectKind.WoodcutterHut },
    category: BuildCategory.Industry,
  },
  {
    label: (m) => m.build.tools.quarry,
    icon: 'quarry',
    key: 'Digit6',
    tool: { type: 'build', kind: ObjectKind.Quarry },
    category: BuildCategory.Industry,
  },
  {
    label: (m) => m.build.tools.farm,
    icon: 'farm',
    key: 'Digit7',
    tool: { type: 'build', kind: ObjectKind.WheatFarm },
    category: BuildCategory.Food,
  },
  {
    label: (m) => m.build.tools.thinWall,
    icon: 'thinWall',
    key: 'Digit4',
    tool: { type: 'build', kind: ObjectKind.ThinWall },
    category: BuildCategory.Castle,
    group: BuildGroup.Walls,
  },
  {
    label: (m) => m.build.tools.lowWall,
    icon: 'lowWall',
    key: 'Digit5',
    tool: { type: 'build', kind: ObjectKind.LowWall },
    category: BuildCategory.Castle,
    group: BuildGroup.Walls,
  },
  {
    label: (m) => m.build.tools.wall,
    icon: 'wall',
    key: 'Digit8',
    tool: { type: 'build', kind: ObjectKind.Wall },
    category: BuildCategory.Castle,
    group: BuildGroup.Walls,
  },
  {
    label: (m) => m.build.tools.greatWall,
    icon: 'greatWall',
    key: 'KeyH',
    tool: { type: 'build', kind: ObjectKind.GreatWall },
    category: BuildCategory.Castle,
    group: BuildGroup.Walls,
  },
  {
    label: (m) => m.build.tools.gate,
    icon: 'gate',
    key: 'Digit9',
    tool: { type: 'build', kind: ObjectKind.Gate },
    category: BuildCategory.Castle,
    group: BuildGroup.Gates,
  },
  {
    label: (m) => m.build.tools.greatGate,
    icon: 'greatGate',
    key: 'KeyG',
    tool: { type: 'build', kind: ObjectKind.GreatGate },
    category: BuildCategory.Castle,
    group: BuildGroup.Gates,
  },
  {
    label: (m) => m.build.tools.tower,
    icon: 'tower',
    key: 'Digit0',
    tool: { type: 'build', kind: ObjectKind.Tower },
    category: BuildCategory.Castle,
    group: BuildGroup.Towers,
  },
  {
    label: (m) => m.build.tools.roundTower,
    icon: 'roundTower',
    key: 'KeyO',
    tool: { type: 'build', kind: ObjectKind.RoundTower },
    category: BuildCategory.Castle,
    group: BuildGroup.Towers,
  },
  {
    label: (m) => m.build.tools.stairs,
    icon: 'stairs',
    key: 'KeyT',
    tool: { type: 'build', kind: ObjectKind.Stairs },
    category: BuildCategory.Castle,
    group: BuildGroup.Towers,
  },
  {
    label: (m) => m.build.tools.barracks,
    icon: 'barracks',
    key: 'KeyB',
    tool: { type: 'build', kind: ObjectKind.Barracks },
    category: BuildCategory.Castle,
    group: BuildGroup.Military,
  },
  {
    label: (m) => m.build.tools.siegeWorkshop,
    icon: 'siegeWorkshop',
    key: 'KeyJ',
    tool: { type: 'build', kind: ObjectKind.SiegeWorkshop },
    category: BuildCategory.Castle,
    group: BuildGroup.Military,
  },
  {
    label: (m) => m.build.tools.ironMine,
    icon: 'ironMine',
    key: 'KeyI',
    tool: { type: 'build', kind: ObjectKind.IronMine },
    category: BuildCategory.Industry,
  },
  {
    label: (m) => m.build.tools.blacksmith,
    icon: 'blacksmith',
    key: 'KeyF',
    tool: { type: 'build', kind: ObjectKind.Blacksmith },
    category: BuildCategory.Industry,
  },
  {
    label: (m) => m.build.tools.armourer,
    icon: 'armourer',
    key: 'KeyM',
    tool: { type: 'build', kind: ObjectKind.Armourer },
    category: BuildCategory.Industry,
  },
  DEMOLISH_TOOL,
]);

/** The key a button shows for `code`: `8` for `Digit8`, `X` for `KeyX`. */
export function keyLabel(code: string): string {
  return code.replace(/^(Digit|Key)/, '');
}

/** True when `a` and `b` are the same tool (or both null). */
export function sameTool(a: BuildTool, b: BuildTool): boolean {
  if (a === null || b === null) return a === b;
  if (a.type === 'build' && b.type === 'build') return a.kind === b.kind;
  return a.type === b.type;
}

/** The category tab `tool` sits under; null for Demolish and for no tool. Use to open the tab of a hotkey's tool. */
export function categoryOf(tool: BuildTool): BuildCategory | null {
  return BUILD_TOOLS.find((entry) => sameTool(entry.tool, tool))?.category ?? null;
}
