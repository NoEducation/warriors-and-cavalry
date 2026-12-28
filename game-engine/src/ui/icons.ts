import { CASTLE_ICONS } from './castle-icons';
import { VILLAGE_ICONS } from './village-icons';
// Inline SVG icons for the build and resource bars and the building panel, drawn in code on a 16 by 16 grid (no image assets).
import { ResourceKind } from '../sim/resource-kind';
import { UnitKind } from '../sim/unit-kind';
import { C, HAMMER, SHEAF, crenels, line, path, rect } from './icon-shapes';
import { CREST, DICE, GLOBE, MAP, PLAY, SPEAKER, SWORDS } from './menu-icons';
import { GOODS } from './goods-icons';
import { PORTRAITS } from './soldier-icons';
import { SIGN_SHAPES } from './sign-icons';
import { STANCE_SHAPES } from './stance-icons';

/** Every icon's name. */
export type IconName =
  | 'wood'
  | 'stone'
  | 'food'
  | 'iron'
  | 'sword'
  | 'armour'
  | 'peasant'
  | 'castle'
  | 'industry'
  | 'farmTab'
  | 'town'
  | 'keep'
  | 'gothicKeep'
  | 'hovel'
  | 'woodcutter'
  | 'quarry'
  | 'ironMine'
  | 'blacksmith'
  | 'armourer'
  | 'farm'
  | 'wall'
  | 'thinWall'
  | 'lowWall'
  | 'greatWall'
  | 'gate'
  | 'greatGate'
  | 'tower'
  | 'roundTower'
  | 'stairs'
  | 'barracks'
  | 'soldier'
  | 'technology'
  | 'lightCavalry'
  | 'spearman'
  | 'archer'
  | 'knight'
  | 'crossbowman'
  | 'mountedKnight'
  | 'siegeWorkshop'
  | 'catapult'
  | 'ram'
  | 'demolish'
  | 'play'
  | 'swords'
  | 'globe'
  | 'map'
  | 'dice'
  | 'crest'
  | 'lord'
  | 'speaker'
  | 'stanceAggressive'
  | 'stanceDefensive'
  | 'stanceStand'
  | 'stanceRaze'
  | 'hourglass'
  | 'wayBlocked'
  | 'skull';

/** Each icon's inner SVG markup on a `0 0 16 16` view box. */
export const ICONS: Readonly<Record<IconName, string>> = Object.freeze({
  ...GOODS,
  castle:
    rect(2, 6, 12, 9, C.stone) +
    crenels(2, 4, 4, C.stone) +
    rect(6, 10, 4, 5, C.woodDark) +
    rect(7, 1, 1, 5, C.dark) +
    path('M8 1 L12 2.5 L8 4 Z', C.red),
  industry: path('M0 4H7V3H16V7L11 8 10 11 14 13V15H3V13L7 11 6 8Q1 8 0 4Z', C.gold) +
    rect(7, 3, 9, 1.5, C.ring) + rect(4, 13, 9, 1, C.woodDark),
  farmTab: '<g transform="rotate(32 8 8)">' + SHEAF + '</g>',
  town:
    path('M1 8 L8 2 L15 8 Z', C.roof) +
    rect(3, 8, 10, 7, C.ring) +
    rect(7, 10, 3, 5, C.woodDark) +
    rect(4, 9, 2, 2, C.dark),
  ...CASTLE_ICONS,
  ...VILLAGE_ICONS,
  ...PORTRAITS,
  demolish: HAMMER + line(2, 2, 7, 7, 2, C.red) + line(7, 2, 2, 7, 2, C.red),
  play: PLAY,
  swords: SWORDS,
  globe: GLOBE,
  map: MAP,
  dice: DICE,
  crest: CREST,
  // Three plaques joined like the nodes of the tree.
  technology: line(8, 5, 8, 8, 1.5, C.gold) + line(3.5, 8, 12.5, 8, 1.5, C.gold) + line(3.5, 8, 3.5, 11, 1.5, C.gold) + line(12.5, 8, 12.5, 11, 1.5, C.gold) +
    rect(5, 1, 6, 5, C.gold) + rect(6, 2, 4, 3, C.red) + rect(1, 10, 5, 5, C.gold) + rect(2, 11, 3, 3, C.wood) + rect(10, 10, 5, 5, C.gold) + rect(11, 11, 3, 3, C.wood),
  speaker: SPEAKER,
  ...STANCE_SHAPES,
  ...SIGN_SHAPES,
});

/** The icon of each resource. */
export const RESOURCE_ICONS: Readonly<Record<ResourceKind, IconName>> = Object.freeze({
  [ResourceKind.Wood]: 'wood',
  [ResourceKind.Stone]: 'stone',
  [ResourceKind.Food]: 'food',
  [ResourceKind.Iron]: 'iron',
  [ResourceKind.Swords]: 'sword',
  [ResourceKind.Armour]: 'armour',
});

/** The icon of each soldier kind. */
export const UNIT_ICONS: Readonly<Record<UnitKind, IconName>> = Object.freeze({
  [UnitKind.Spearman]: 'spearman',
  [UnitKind.Archer]: 'archer',
  [UnitKind.Catapult]: 'catapult',
  [UnitKind.BatteringRam]: 'ram',
  [UnitKind.Berserker]: 'knight', [UnitKind.Knight]: 'knight',
  [UnitKind.Crossbowman]: 'crossbowman', [UnitKind.MountedKnight]: 'mountedKnight',
  [UnitKind.LightCavalry]: 'lightCavalry',
});

/** The full `<svg>` markup of icon `name`, class `icon`, hidden from screen readers. Set as an element's innerHTML. */
export function iconSvg(name: IconName): string {
  return `<svg viewBox="0 0 16 16" class="icon" aria-hidden="true">${ICONS[name]}</svg>`;
}
