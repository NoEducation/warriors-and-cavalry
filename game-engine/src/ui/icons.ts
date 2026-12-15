import { CASTLE_ICONS } from './castle-icons';
import { VILLAGE_ICONS } from './village-icons';
// Inline SVG icons for the build and resource bars and the building panel, drawn in code on a 16 by 16 grid (no image assets).
import { ResourceKind } from '../sim/resource-kind';
import { UnitKind } from '../sim/unit-kind';
import { C, HAMMER, log, SHEAF, crenels, line, path, rect } from './icon-shapes';
import { CREST, DICE, GLOBE, PLAY, SPEAKER, SWORDS } from './menu-icons';
import { ARCHER, KNIGHT, SPEARMAN } from './soldier-icons';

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
  | 'hovel'
  | 'woodcutter'
  | 'stockpile'
  | 'granary'
  | 'quarry'
  | 'ironMine'
  | 'blacksmith'
  | 'armourer'
  | 'farm'
  | 'wall'
  | 'gate'
  | 'tower'
  | 'stairs'
  | 'barracks'
  | 'soldier'
  | 'spearman'
  | 'archer'
  | 'knight'
  | 'siegeWorkshop'
  | 'catapult'
  | 'ram'
  | 'demolish'
  | 'play'
  | 'swords'
  | 'globe'
  | 'dice'
  | 'crest'
  | 'speaker';

/** Each icon's inner SVG markup on a `0 0 16 16` view box. */
export const ICONS: Readonly<Record<IconName, string>> = Object.freeze({
  wood: log(2) + log(9),
  stone:
    rect(4, 3, 7, 5, C.stoneLight) +
    rect(2, 7, 7, 6, C.stone) +
    rect(8, 8, 6, 5, C.stoneDark) +
    rect(2, 12, 12, 1, C.dark),
  food: SHEAF,
  iron:
    path('M2 13 L4 9 L14 9 L12 13 Z', C.ore) +
    path('M4 9 L5.5 6 L13.5 6 L14 9 Z', C.oreLight) +
    path('M5 8 L6 6.5 L9 6.5 L8 8 Z', C.rust) +
    rect(2, 13, 10, 1, C.dark),
  sword:
    path('M7.2 2 L8.8 2 L8.8 10 L8 11.5 L7.2 10 Z', C.iron) +
    rect(4.5, 10, 7, 1.5, C.gold) +
    rect(7.25, 11.5, 1.5, 2.5, C.woodDark) +
    rect(6.75, 14, 2.5, 1, C.gold),
  armour:
    path('M4 3 L6.5 2.5 L8 4 L9.5 2.5 L12 3 L12.5 9 L8 14 L3.5 9 Z', C.iron) +
    line(8, 4, 8, 13.5, 0.8, C.stoneDark) +
    rect(4.5, 9, 7, 1, C.woodDark),
  peasant:
    `<circle cx="8" cy="4" r="2.5" fill="${C.skin}"/>` +
    path('M4 15 L5 8 L11 8 L12 15 Z', C.cloth) +
    rect(5, 11, 6, 1, C.woodDark),
  castle:
    rect(2, 6, 12, 9, C.stone) +
    crenels(2, 4, 4, C.stone) +
    rect(6, 10, 4, 5, C.woodDark) +
    rect(7, 1, 1, 5, C.dark) +
    path('M8 1 L12 2.5 L8 4 Z', C.red),
  industry: rect(2, 11, 9, 4, C.wood) + `<ellipse cx="11" cy="13" rx="2" ry="2" fill="${C.ring}"/>` + HAMMER,
  farmTab:
    path('M3 13 Q2 4 11 3 Q5 6 5 13 Z', C.iron) +
    line(4, 13, 6, 15, 2.5, C.wood) +
    rect(10, 7, 1, 8, C.wheatDark) +
    `<ellipse cx="10.5" cy="6" rx="1.5" ry="2.5" fill="${C.wheat}"/>`,
  town:
    path('M1 8 L8 2 L15 8 Z', C.roof) +
    rect(3, 8, 10, 7, C.ring) +
    rect(7, 10, 3, 5, C.woodDark) +
    rect(4, 9, 2, 2, C.dark),
  ...CASTLE_ICONS,
  ...VILLAGE_ICONS,
  soldier:
    path('M5 5 Q8 0 11 5 Z', C.iron) +
    `<circle cx="8" cy="6" r="2.2" fill="${C.skin}"/>` +
    path('M4 15 L5 9 L11 9 L12 15 Z', C.blue) +
    line(13, 15, 13, 2, 1, C.wood) +
    path('M12 3 L13 0 L14 3 Z', C.iron),
  spearman: SPEARMAN,
  archer: ARCHER,
  knight: KNIGHT,
  catapult: path('M3 11L7 5L12 11Z', C.woodDark) + line(2, 2, 12, 11, 2, C.ring) +
    rect(1, 1, 4, 3, C.stoneLight) + rect(1, 10, 14, 2, C.wood) + rect(2, 12, 3, 3, C.dark) + rect(11, 12, 3, 3, C.dark),
  ram: path('M0 6L3 2H11L14 6Z', C.roof) + rect(2, 6, 2, 8, C.woodDark) + rect(10, 6, 2, 8, C.woodDark) +
    rect(1, 8, 13, 3, C.ring) + rect(13, 7, 3, 5, C.iron),
  demolish: HAMMER + line(2, 2, 7, 7, 2, C.red) + line(7, 2, 2, 7, 2, C.red),
  play: PLAY,
  swords: SWORDS,
  globe: GLOBE,
  dice: DICE,
  crest: CREST,
  speaker: SPEAKER,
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
  [UnitKind.Knight]: 'knight',
});

/** The full `<svg>` markup of icon `name`, class `icon`, hidden from screen readers. Set as an element's innerHTML. */
export function iconSvg(name: IconName): string {
  return `<svg viewBox="0 0 16 16" class="icon" aria-hidden="true">${ICONS[name]}</svg>`;
}
