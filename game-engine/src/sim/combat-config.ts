// Tunable combat numbers: peasants' hit points, training, chasing and raid waves, all in whole ticks and tiles.

/** Frozen so worlds stay reproducible; tune by editing these values here. */
export const COMBAT_CONFIG = Object.freeze({
  /** Hit points of a peasant (workers do not fight back). */
  peasantHitPoints: 20,
  /** Soldiers one Barracks may have queued at once. */
  queueLimit: 5,
  rockFlightTicks: 10,
  /**
   * Damage a soldier must strike for to take one hit point off a wall, gate or tower. Siege engines strike at full
   * weight. Blows too small for a whole hit point add up (see `Structures.damage`).
   */
  castleHardness: 40,
  arrowDamageToRam: 1,
  /** A unit chasing a moving target searches again at most once every this many ticks. */
  chaseReplanTicks: 10,
  /** Most tiles one chase search looks at; a unit or peasant farther off by foot counts as out of reach. */
  chaseMaxExpanded: 4096,
  /**
   * An Archer standing `drop` world units above its target reaches `floor(heightReachFactor * sqrt(drop))` tiles
   * farther (a wall walk: 8, a tower top: 12), at most `heightReachMax`; the same rule on walls, towers and hills.
   */
  heightReachFactor: 7.6,
  heightReachMax: 16,
  /** Ticks of a Keep standing before the first raider wave. */
  firstWaveTicks: 3000,
  /** Ticks between one wave and the next. */
  waveIntervalTicks: 1800,
  /** Tiles from the Keep's centre where a wave appears, in a world without home areas. */
  spawnDistance: 72,
  /** In a match, tiles past the edge of the player's home area where a wave appears (aimed from the area's centre). */
  homeAreaSpawnMargin: 24,
  /** Ticks another player's soldiers must hold an enemy Gate or Tower, unguarded, before it becomes theirs. */
  captureTicks: 100,
  /** Tiles (max(|dx|, |dy|)) from a Gate within which one of its owner's soldiers guards it against capture. */
  captureGuardRange: 3,
  /**
   * Tiles (max(|dx|, |dy|)) from a footprint within which an enemy stops building and repairing there. Below what
   * every building but a wall sees at night (`SIGHT_CONFIG`), so the enemy is usually in the player's sight.
   */
  enemyNearbyRange: 10,
});
