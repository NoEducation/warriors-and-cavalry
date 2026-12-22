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

/** Folded map with a trail and a destination. */
export const MAP =
  path('M1 3L6 1 10 3 15 1V13L10 15 6 13 1 15Z', C.parchment) +
  path('M6 1L10 3V15L6 13Z', C.gold) +
  `<path d="M2 12Q4 6 7 9T12 6" stroke="${C.banner}" fill="none" stroke-dasharray="1.5 1"/>` +
  line(11, 4, 13.5, 6.5, 1, C.banner) + line(13.5, 4, 11, 6.5, 1, C.banner);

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

/** A crowned golden lion on a garnet heater shield. */
export const CREST =
  path('M1 1L8 .2 15 1V7Q15 13 8 16Q1 13 1 7Z', '#9c6528') +
  path('M1.5 1L8 .5 14.5 1V7Q14 13 8 15Q2 13 1.5 7Z', '#ffdb87') +
  path('M2 1.6L8 1 14 1.6V7Q14 12 8 14.5Q2 12 2 7Z', '#52090e') +
  path('M2 1.6L8 1V14.5Q2 12 2 7Z', '#81131a') +
  path('M6 2L7 3 8 1.8 9 3 10 2 9 4H6Z M5 5L7 4H9L10 6 9 7 10 9 9 10 11 12H8L8.5 11 7 10 6 12H4L5 11 6 9 8 8 7 7 5 9 3 8 5 7 4 6 3 4 6 6 7 5.5Z', '#f7c456') +
  '<path d="M9 9Q13 10 11 6Q10 4 13 3Q12 4 13 5" fill="none" stroke="#efae39" stroke-width=".8"/>';

/** A speaker sending out two sound waves. */
export const SPEAKER =
  path('M2 6 L5 6 L9 2.5 L9 13.5 L5 10 L2 10 Z', C.parchment) +
  `<path d="M11 5.5 Q12.8 8 11 10.5" fill="none" stroke="${C.gold}" stroke-width="1.2"/>` +
  `<path d="M12.6 3.5 Q15.6 8 12.6 12.5" fill="none" stroke="${C.gold}" stroke-width="1.2"/>`;
