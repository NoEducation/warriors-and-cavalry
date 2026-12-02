// Tunable wildlife numbers: how herds are placed, how they follow their leader and how they retry blocked walks.

/** Frozen so worlds stay reproducible; tune by editing these values here. */
export const WILDLIFE_CONFIG = Object.freeze({
  /** Mixed into the world seed so wildlife placement and wandering have their own random stream. */
  seedSalt: 0x51d1fe,
  /** A follower tries to stand within this many tiles of its leader. */
  followRadius: 2,
  /** Goals a leader tries before it gives up and rests. */
  goalTries: 6,
  /** Most tiles a path search for an animal may expand. */
  maxExpanded: 300,
  /** Ticks an animal waits after its first failed search; doubles with each further failure. */
  retryBaseTicks: 20,
  retryMaxTicks: 640,
  /** Ticks between two checks for a person nearby. */
  alarmCheckTicks: 10,
  /** Failed searches after which a follower stops chasing its leader and rests. */
  followerGiveUp: 2,
  /** One deer herd is placed per this many grass tiles on the map. */
  grassPerDeerHerd: 600,
  /** One wolf pack is placed per this many grass tiles on the map. */
  grassPerWolfPack: 2500,
  /** Fewest Grass tiles on the whole map; below this total no groups are placed. */
  minGrassForGroup: 150,
  /** Least distance, in tiles, between two group homes. */
  groupSpacing: 10,
  /** Random spots tried for each group before it is skipped. */
  placeAttemptsPerGroup: 40,
});
