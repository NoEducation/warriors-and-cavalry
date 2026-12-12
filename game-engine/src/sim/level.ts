// The three levels a game can be played at; they set how strong the raiders are (and, later, the computer player).

/** Every level, easiest first. */
export const LEVELS = Object.freeze(['easy', 'medium', 'hard'] as const);

/** One of the three levels. */
export type Level = (typeof LEVELS)[number];
