// The symbols of the signs over buildings without a worker, on the 16 by 16 grid. No DOM.
import { C, line, path, rect } from './icon-shapes';

export const SIGN_SHAPES = Object.freeze({
  /** A peasant will come: sand running through a glass. */
  hourglass: rect(3, 1, 10, 2, C.gold) + rect(3, 13, 10, 2, C.gold) +
    path('M4 3H12Q12 6 9 8 12 10 12 13H4Q4 10 7 8 4 6 4 3Z', C.parchment) +
    path('M5.5 5H10.5L8 7.5ZM5 13Q5.5 10.5 8 10.5T11 13Z', C.wheat),
  /** Nobody gets through: a no-entry disc. */
  wayBlocked: `<circle cx="8" cy="8" r="7" fill="${C.red}"/>` + rect(3.5, 6.5, 9, 3, C.parchment),
  /** The last peasant was killed there. */
  skull: path('M8 1Q14 1 14 7 14 10 11.5 11V14H4.5V11Q2 10 2 7 2 1 8 1Z', C.parchment) +
    rect(4.5, 6, 2.5, 3, C.dark) + rect(9, 6, 2.5, 3, C.dark) + line(6.8, 11.5, 6.8, 14, 0.8, C.dark) + line(9.2, 11.5, 9.2, 14, 0.8, C.dark),
});
