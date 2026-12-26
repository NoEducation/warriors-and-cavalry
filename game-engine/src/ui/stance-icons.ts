// The icons of the four stances, on the 16 by 16 grid.
import { C, line, path, rect } from './icon-shapes';
import { SWORDS } from './menu-icons';

export const STANCE_SHAPES = {
  /** Crossed swords. */
  stanceAggressive: SWORDS,
  /** A shield. */
  stanceDefensive: path('M2 2H14V8Q14 13 8 15.5Q2 13 2 8Z', C.gold) + path('M3.5 3.5H12.5V8Q12.5 12 8 14Q3.5 12 3.5 8Z', C.blue) + rect(7.2, 3.5, 1.6, 10, C.parchment) + rect(3.6, 6.5, 8.8, 1.6, C.parchment),
  /** A banner planted in the ground. */
  stanceStand: line(5, 1, 5, 14, 1.4, C.ring) + path('M5.5 2H14L11.5 5 14 8H5.5Z', C.red) + rect(1, 13, 11, 2, C.stone) + rect(3, 12, 4, 1, C.stoneLight),
  /** A house in flames. */
  stanceRaze: path('M1 9L8 4 15 9Z', C.roof) + rect(3, 9, 10, 6, C.stone) + rect(6.5, 11, 3, 4, C.woodDark) +
    path('M8 0Q12 3 11 6 10 9 8 9 5 9 5 6 5 4 7 4 8 3 8 0Z', C.gold) + path('M8 4Q10 6 8 8.5 6 7 8 4Z', C.red),
} as const;
