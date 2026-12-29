// Game-wide settings, in one frozen object.

export const GAME_CONFIG = Object.freeze({
  /** Map width and height in tiles. */
  mapSize: 512,
  /** CSS pixels per rendered pixel (rounded to whole device pixels at runtime). */
  pixelScale: 2,
  /** Use one CSS pixel per rendered pixel when inspecting a small group of figures. */
  detailDistance: 24,
  /** Up to this camera distance the signs over buildings without a worker say their reason in words. */
  signWordsDistance: 70,
  /** Height of such a sign's foot above the building's floor, per footprint tile (above the health bar). */
  signHeightPerTile: 1.1,
  /** Frames averaged for the FPS reading. */
  fpsSamples: 60,
  /** Milliseconds between FPS display updates. */
  fpsUpdateMs: 500,
  /** Seconds a HUD message (e.g. a rejected placement) stays visible. */
  messageSeconds: 2,
  /** Seconds the news that a player left an online match stays visible: nobody is waiting for it, so it needs longer. */
  newsSeconds: 6,
  /** Seconds the raid warning, with its arrow toward a new wave, stays up. */
  raidWarningSeconds: 12,
  /** Milliseconds between minimap redraws of buildings and soldiers. */
  minimapRefreshMs: 250,
  /** Default length of the opening stage in ticks (3 minutes); a setup screen may choose another per match. */
  openingTicks: 1800,
  /** Opening time in minutes for peaceful practice. Once the castle stands, there is no time limit. */
  practiceMinutes: Object.freeze({ easy: 15, medium: 6, hard: 3 }),
  /** The showcase map behind the start screen: its seed and size in tiles (smaller than a game map, quick to make). */
  menuSeed: 8,
  menuMapSize: 128,
  /** Most seconds the start menu waits for its showcase map; a slower computer gets the menu first and the map later. */
  menuWaitSeconds: 5,
  /** Seconds the start screen's camera takes to circle the showcase map once. */
  menuOrbitSeconds: 120,
  /** The middle tile of the start screen's castle, which the camera circles: a plain between the sea and the mountains. */
  menuCastle: Object.freeze({ tx: 61, ty: 30 }),
  menuCameraDistance: 46,
  /** Where the start screen's camera starts, in radians: over the sea, looking at the castle's gate. */
  menuStartYaw: 2.6,
  /** How far right of the picture's middle the castle stands, as a share of its width: the menu covers the left. */
  menuFocusShift: 0.13,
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
   * Online matches: how a client keeps close to the gate, so a command takes effect soon after its turn closes, while
   * units still move smoothly (see `LockstepPacing`): the clock runs between 0.9× and 1.2× real time to keep at least
   * 0.2 of a tick before the gate over the last 10-20 ticks; a margin beyond 5 ticks (a stall, a background tab) is
   * run at once, at most 20 ticks a frame; ticks held back at the gate, up to 3, run as soon as it opens.
   */
  lockstepPacing: Object.freeze({
    owedTicks: 3,
    spareWindowTicks: 10,
    targetMargin: 0.2,
    rateGain: 0.1,
    minRate: 0.9,
    maxRate: 1.2,
    slackTicks: 5,
    catchUpTicks: 20,
  }),
});
