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
   * Online matches: how a client keeps close to the gate, so a command takes effect soon after its turn closes (see
   * `LockstepPacing`): ticks held back at the gate that still run once it opens, the window over which unneeded buffer
   * is measured, how much faster than real time it is drained, the buffer beyond which it is run at once (after a
   * stall or a background tab), and the most extra ticks in one frame.
   */
  lockstepPacing: Object.freeze({ owedTicks: 3, spareWindowTicks: 10, drainRate: 0.2, slackTicks: 5, catchUpTicks: 20 }),
});
