// Sound tuning: how far sounds carry, how many play at once, voice and music timing, default volumes.

/** Frozen; tune by editing the source. Times are seconds, volumes 0..1. */
export const AUDIO_CONFIG = Object.freeze({
  /** A tick jump bigger than this between frames (a hidden tab caught up) is skipped silently. */
  staleTicks: 20,
  /** Sounds are heard up to the camera's distance from its focus times this, in tiles. */
  hearRadiusFactor: 1.2,
  /** Plays of one cue at once. */
  perCueCap: 4,
  /** Sounds at once, all cues together. */
  totalCap: 16,
  /** Each play's speed is 1 ± up to this, so repeats do not sound mechanical. */
  pitchJitter: 0.06,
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
