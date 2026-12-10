// One sound to play: what, where on the map, and how long after now.
import type { SoundCue } from './sound-cue';

/** A point on the ground, in world units (tiles). */
export interface GroundSpot {
  readonly x: number;
  readonly z: number;
}

/** A sound moment the world made. */
export interface SoundEvent {
  readonly cue: SoundCue;
  /** Where it happened; null for a cue heard everywhere (`GLOBAL_CUES`). */
  readonly at: GroundSpot | null;
  /** Seconds after now to play it (an arrow hits when it lands). */
  readonly delaySeconds: number;
}
