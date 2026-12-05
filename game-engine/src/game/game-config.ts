// Game-wide settings, in one frozen object.

export const GAME_CONFIG = Object.freeze({
  /** Map width and height in tiles. */
  mapSize: 512,
  /** CSS pixels per rendered pixel (rounded to whole device pixels at runtime). */
  pixelScale: 2,
  /** Frames averaged for the FPS reading. */
  fpsSamples: 60,
  /** Milliseconds between FPS display updates. */
  fpsUpdateMs: 500,
  /** Seconds a HUD message (e.g. a rejected placement) stays visible. */
  messageSeconds: 2,
  /** Seconds the raid warning, with its arrow toward a new wave, stays up. */
  raidWarningSeconds: 12,
  /** Milliseconds between minimap redraws of buildings and soldiers. */
  minimapRefreshMs: 250,
  /** Default length of the opening stage in ticks (3 minutes); a setup screen may choose another per match. */
  openingTicks: 1800,
  /** Seed of the map shown when the URL names none (or an invalid one). */
  defaultSeed: 1,
  /** Speed multipliers the player can step through, slowest first. */
  simulationSpeeds: Object.freeze([1, 2, 4] as const),
  /** Most ticks run in one frame; time beyond that (a long stall, a hidden tab) is dropped. */
  maxTicksPerFrame: 10,
  /**
   * Milliseconds between simulation steps while the tab is hidden (no frames are drawn then); browsers may stretch
   * this to a second or more.
   */
  backgroundTickMs: 100,
  /** Most ticks run in one step while the tab is hidden (a minute at 1x), so a throttled timer loses no time. */
  maxTicksInBackground: 600,
  /**
   * Online matches: turns a client may fall behind its normal distance from the gate (the input delay plus one turn)
   * before it runs extra ticks to catch up, e.g. after a stall or when its tab comes back from the background.
   */
  lockstepSlackTurns: 2,
  /** Online matches: most extra ticks run in one frame while catching up. */
  lockstepCatchUpTicks: 20,
});
