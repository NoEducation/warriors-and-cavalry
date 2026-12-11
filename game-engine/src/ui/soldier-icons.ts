// The soldier kinds' icons on the 16 by 16 grid: a spearman with helmet, shield and spear, an archer with hood and bow,
// a knight in plate with sword and heater shield.
import { C, line, path, rect } from './icon-shapes';

/** A helmeted spearman in blue with a round shield and a spear held upright. */
export const SPEARMAN =
  path('M5 5 Q8 0 11 5 Z', C.iron) +
  rect(4.5, 4.5, 7, 1, C.stoneDark) +
  `<circle cx="8" cy="6.5" r="2" fill="${C.skin}"/>` +
  path('M4.5 15 L5.5 9 L10.5 9 L11.5 15 Z', C.blue) +
  line(13, 15, 13, 2, 1, C.wood) +
  path('M12 3 L13 0 L14 3 Z', C.iron) +
  `<circle cx="5" cy="11.5" r="2.6" fill="${C.red}"/>` +
  `<circle cx="5" cy="11.5" r="0.9" fill="${C.iron}"/>`;

/** A hooded archer in green drawing a bow, the arrow nocked. */
export const ARCHER =
  path('M5 7 Q5 2 8 2 Q11 2 11 7 Z', C.green) +
  `<circle cx="8" cy="6" r="1.8" fill="${C.skin}"/>` +
  path('M4.5 15 L5.5 9 L10.5 9 L11.5 15 Z', C.green) +
  rect(5.5, 11, 5, 1, C.woodDark) +
  `<path d="M12 2 Q16 8.5 12 15" fill="none" stroke="${C.wood}" stroke-width="1.2"/>` +
  line(12, 2, 12, 15, 0.5, C.ring) +
  line(6, 8.5, 14.5, 8.5, 0.7, C.woodDark) +
  path('M14 7.5 L16 8.5 L14 9.5 Z', C.iron);

/** A knight in plate with a closed helm, a red surcoat stripe, a sword held up and a heater shield. */
export const KNIGHT =
  path('M5 7 L5 3 Q8 1 11 3 L11 7 Z', C.iron) +
  rect(5.5, 4.5, 5, 0.8, C.dark) +
  path('M4.5 15 L5 8 L11 8 L11.5 15 Z', C.iron) +
  rect(7.2, 8, 1.6, 7, C.red) +
  line(13, 14, 13, 3, 1, C.stoneLight) +
  rect(11.5, 12, 3, 1, C.gold) +
  rect(12.5, 13, 1, 2, C.woodDark) +
  path('M2 9 L7 9 L7 12 Q4.5 15.5 2 12 Z', C.blue) +
  rect(4, 9, 1, 5, C.gold);

