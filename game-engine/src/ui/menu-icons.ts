// The start menu's icons, drawn on the 16 by 16 grid in the menu's gold and parchment.
import { C, line, path, rect } from './icon-shapes';

/** A play triangle. */
export const PLAY = path('M4 2 L14 8 L4 14 Z', C.parchment);

/** Two crossed swords, blades up, with gold hilts. */
export const SWORDS =
  line(3, 3, 12, 12, 1.6, C.parchment) +
  line(13, 3, 4, 12, 1.6, C.parchment) +
  line(10, 13, 14, 9, 1.4, C.gold) +
  line(6, 13, 2, 9, 1.4, C.gold) +
  rect(12, 12, 2, 2, C.gold) +
  rect(2, 12, 2, 2, C.gold);

/** A globe: a ring with a meridian and two parallels. */
export const GLOBE =
  `<circle cx="8" cy="8" r="6" fill="none" stroke="${C.parchment}" stroke-width="1.3"/>` +
  `<ellipse cx="8" cy="8" rx="2.6" ry="6" fill="none" stroke="${C.parchment}" stroke-width="1"/>` +
  line(2.5, 5.5, 13.5, 5.5, 1, C.parchment) +
  line(2.5, 10.5, 13.5, 10.5, 1, C.parchment);

/** A die showing five. */
export const DICE =
  `<rect x="2" y="2" width="12" height="12" rx="2.5" fill="${C.parchment}"/>` +
  [
    [5, 5],
    [11, 5],
    [8, 8],
    [5, 11],
    [11, 11],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="${C.banner}"/>`)
    .join('');

/** A heater shield in banner red with a gold rim and a gold chevron. */
export const CREST =
  path('M2 1 L14 1 L14 7 Q14 13 8 15 Q2 13 2 7 Z', C.gold) +
  path('M3.3 2.3 L12.7 2.3 L12.7 7 Q12.7 12 8 13.6 Q3.3 12 3.3 7 Z', C.banner) +
  path('M4 9 L8 5.5 L12 9 L12 10.6 L8 7.1 L4 10.6 Z', C.gold);

/** A speaker sending out two sound waves. */
export const SPEAKER =
  path('M2 6 L5 6 L9 2.5 L9 13.5 L5 10 L2 10 Z', C.parchment) +
  `<path d="M11 5.5 Q12.8 8 11 10.5" fill="none" stroke="${C.gold}" stroke-width="1.2"/>` +
  `<path d="M12.6 3.5 Q15.6 8 12.6 12.5" fill="none" stroke="${C.gold}" stroke-width="1.2"/>`;
