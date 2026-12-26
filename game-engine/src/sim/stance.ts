// How a soldier behaves while it has no order: how far it goes after enemies, and whether it comes back.

/** Every stance, in display and checksum order. New soldiers are `defensive`. */
export const STANCES = Object.freeze(['aggressive', 'defensive', 'stand', 'raze'] as const);

/**
 * `aggressive`: goes for enemy soldiers past its sight and stays where the fight ends. `defensive`: fights near its post
 * and returns to it. `stand`: never takes a step. `raze`: goes from one enemy building to the next; with none near, as
 * `defensive`.
 */
export type Stance = (typeof STANCES)[number];

/** Tunable stance numbers, in whole tiles and ticks; frozen so worlds stay reproducible. */
export const STANCE_CONFIG = Object.freeze({
  /** How many tiles past its sight an aggressive soldier notices enemies. */
  aggressiveSightBonus: 6,
  /** How far off a razing soldier looks for its next building. */
  razeRange: 30,
  /** A razing soldier looks for a building once every this many ticks. */
  razeSearchTicks: 10,
  /** Ticks a soldier remembers who hit it. */
  attackerTicks: 100,
});
