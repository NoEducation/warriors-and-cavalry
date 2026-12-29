// Sound tuning: how far sounds carry, how many play at once, voice and music timing, default volumes.

/** Frozen; tune by editing the source. Times are seconds, volumes 0..1. */
export const AUDIO_CONFIG = Object.freeze({
  /** A tick jump bigger than this between frames (a hidden tab caught up) is skipped silently. */
  staleTicks: 20,
  /** Sounds are heard up to the camera's distance from its focus times this, in tiles. */
  hearRadiusFactor: 1.2,
  /** Sounds at once, all cues together. */
  totalCap: 16,
  /** The camera's distance up to which sounds play full, in tiles; from further away the whole map grows quieter. */
  fullDistance: 40,
  /** How far to one side a sound at the edge of hearing is panned (1 would leave the other ear empty). */
  maxPan: 0.7,
  /** The highest tones left of a sound close by and of one at the edge of hearing, in hertz: air swallows them. */
  nearHz: 18000,
  farHz: 1400,
  /** Seconds a sound cut short for a louder one takes to fade, so it does not click. */
  cutSeconds: 0.06,
  /** Each voice's speed is 1 ± up to this. */
  voicePitchJitter: 0.04,
  /** Seconds after a voice before the next one. */
  voiceCooldownSeconds: 1.5,
  /** Seconds the battle music holds after the player's soldiers last struck. */
  battleHoldSeconds: 12,
  /** Seconds a change of music fades over. */
  crossfadeSeconds: 3,
  defaultMusic: 0.5,
  defaultEffects: 0.8,
  /** The outdoor bed's level under the effects volume. */
  ambienceGain: 0.35,
  /** The highest tones of the bed left by day (all of them) and at night (the wind, without the birds), in hertz. */
  ambienceDayHz: 20000,
  ambienceNightHz: 700,
});
