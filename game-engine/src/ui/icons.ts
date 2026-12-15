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
  keep:
    rect(3, 5, 10, 10, C.stone) +
    crenels(3, 3, 4, C.stone) +
    rect(3, 5, 10, 1, C.stoneDark) +
    rect(6, 10, 4, 5, C.woodDark) +
    rect(7, 7, 2, 2, C.dark) +
    rect(12, 0, 1, 4, C.dark) +
    path('M12 0 L15 1 L12 2 Z', C.red),
  hovel: path('M1 9 L8 3 L15 9 Z', C.wheatDark) + rect(3, 9, 10, 6, C.wood) + rect(7, 11, 3, 4, C.woodDark),
  woodcutter:
    rect(2, 10, 10, 5, C.wood) +
    `<ellipse cx="7" cy="10" rx="5" ry="1.5" fill="${C.ring}"/>` +
    line(5, 10, 11, 3, 1.5, C.woodDark) +
    path('M10 1 L14 3 L12 7 L9 4 Z', C.iron),
  stockpile:
    [rect(1, 8, 7, 7, C.wood), rect(8, 8, 7, 7, C.wood), rect(4, 2, 7, 6, C.wood)].join('') +
    line(1, 8, 8, 15, 1, C.woodDark) +
    line(8, 8, 15, 15, 1, C.woodDark) +
    line(4, 2, 11, 8, 1, C.woodDark),
  granary:
    path('M4 15 Q2 9 5 6 L11 6 Q14 9 12 15 Z', C.ring) +
    rect(5, 5, 6, 1.5, C.woodDark) +
    path('M5 5 L6 2 L10 2 L11 5 Z', C.ring) +
    `<ellipse cx="8" cy="11" rx="2" ry="2.5" fill="${C.wheat}"/>`,
  quarry:
    path('M1 15 L3 9 L8 7 L13 9 L15 15 Z', C.stone) +
    path('M8 7 L13 9 L15 15 L9 15 Z', C.stoneDark) +
    line(4, 13, 11, 2, 1.5, C.wood) +
    path('M7 2 Q11 0 15 4 Q11 2 9 4 Z', C.iron),
  ironMine:
    path('M1 15 L3 7 Q8 2 13 7 L15 15 Z', C.ore) +
    path('M5 15 L5 10 L11 10 L11 15 Z', C.dark) +
    rect(4.5, 9, 7, 1.5, C.wood) +
    rect(4.5, 9, 1.5, 6, C.wood) +
    rect(10, 9, 1.5, 6, C.wood) +
    [3, 12].map((x) => rect(x, 6, 1.5, 1.5, C.rust)).join(''),
  blacksmith:
    path('M2 13 L4 9 L12 9 L12 11 L9 11 L10 13 Z', C.ore) +
    rect(5, 13, 6, 2, C.woodDark) +
    rect(11.5, 3, 1.5, 6, C.wood) +
    rect(9.5, 2, 5.5, 2.5, C.iron) +
    rect(2, 8, 3, 1, C.red),
  armourer:
    rect(7.25, 10, 1.5, 5.5, C.woodDark) +
    rect(3, 3, 10, 1.5, C.woodDark) +
    path('M4.5 4.5 L11.5 4.5 L11 10 Q8 12.5 5 10 Z', C.iron) +
    rect(7.6, 4.5, 0.8, 6.5, C.stoneDark),
  farm:
    rect(1, 7, 14, 8, C.green) +
    [8, 11, 14].map((y) => rect(2, y, 12, 1.5, C.wheat)).join('') +
    `<circle cx="12" cy="3" r="2" fill="${C.wheat}"/>`,
  wall:
    rect(1, 6, 14, 9, C.stone) +
    crenels(1, 4, 5, C.stone) +
    [9, 12].map((y) => rect(1, y, 14, 0.75, C.stoneDark)).join('') +
    rect(5, 6, 0.75, 3, C.stoneDark) +
    rect(10, 9, 0.75, 3, C.stoneDark),
  gate:
    rect(1, 4, 14, 11, C.stone) +
    crenels(1, 2, 5, C.stone) +
    path('M4 15 L4 9 Q8 4 12 9 L12 15 Z', C.dark) +
    [6, 8, 10].map((x) => rect(x, 7, 0.75, 8, C.iron)).join('') +
    rect(4, 11, 8, 0.75, C.iron),
  tower:
    rect(4, 4, 8, 11, C.stone) +
    crenels(3, 1, 4, C.stone) +
    rect(3, 3, 10, 2, C.stone) +
    rect(3, 5, 10, 1, C.stoneDark) +
    rect(7.5, 7, 1, 3, C.dark) +
    rect(6, 12, 4, 3, C.woodDark),
  stairs:
    rect(10, 3, 5, 12, C.stone) +
    crenels(10, 1, 2, C.stone) +
    [0, 1, 2, 3].map((i) => rect(2 + i * 2, 13 - i * 3, 2, 2 + i * 3, i % 2 === 0 ? C.stoneLight : C.stone)).join('') +
    rect(1, 14.25, 14, 0.75, C.stoneDark),
  barracks:
    path('M1 7 L8 2 L15 7 Z', C.woodDark) +
    rect(2, 7, 12, 8, C.stone) +
    rect(7, 10, 3, 5, C.woodDark) +
    [3.5, 11.5].map((x) => rect(x, 9, 1, 3, C.dark)).join('') +
    line(13, 15, 15, 1, 1, C.wood) +
    path('M14.4 0 L16 2 L15 3 Z', C.iron),
  soldier:
    path('M5 5 Q8 0 11 5 Z', C.iron) +
    `<circle cx="8" cy="6" r="2.2" fill="${C.skin}"/>` +
    path('M4 15 L5 9 L11 9 L12 15 Z', C.blue) +
    line(13, 15, 13, 2, 1, C.wood) +
    path('M12 3 L13 0 L14 3 Z', C.iron),
  spearman: SPEARMAN,
  archer: ARCHER,
  knight: KNIGHT,
  siegeWorkshop: rect(2, 6, 12, 8, C.wood) + path('M0 7L8 1L16 7Z', C.roof) +
    rect(4, 8, 8, 6, C.dark) + rect(6, 9, 4, 5, C.ring) + rect(7, 10, 2, 3, C.woodDark),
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
