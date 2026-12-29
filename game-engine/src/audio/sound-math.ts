// Where a sound sits for the listener: how loud with distance from the camera's focus, and how far left or right.
import { AUDIO_CONFIG } from './audio-config';
import type { GroundSpot } from './sound-event';

/** The listener: the point the camera looks at, how far it hears, and the camera's heading (`CameraRig.heading`). */
export interface Listener {
  readonly x: number;
  readonly z: number;
  /** Tiles from the focus at which a sound fades to silence. */
  readonly radius: number;
  /** Tiles from the camera to its focus: the further away, the quieter everything on the map. */
  readonly distance: number;
  /** Radians; at 0 screen right is +x, growing counter-clockwise seen from above. */
  readonly heading: number;
}

/** How loud (0..1), where between the left (-1) and right (+1) speaker, and how dull a sound plays. */
export interface SoundPlacement {
  readonly gain: number;
  readonly pan: number;
  /** The highest tones that reach the listener, in hertz. */
  readonly cutoffHz: number;
}

/**
 * Places a sound made at `at` for `listener`: loudest at the focus of a close camera, fading to silence at `radius`
 * and as the camera draws away, losing its high tones on the way, and panned by how far it lies to the screen's right
 * or left. A sound heard everywhere (`at` null) plays full, clear and centred.
 */
export function placeSound(at: GroundSpot | null, listener: Listener): SoundPlacement {
  const { fullDistance, maxPan, nearHz, farHz } = AUDIO_CONFIG;
  if (!at) return { gain: 1, pan: 0, cutoffHz: nearHz };
  const dx = at.x - listener.x;
  const dz = at.z - listener.z;
  const nearness = Math.max(0, 1 - Math.hypot(dx, dz) / listener.radius);
  const gain = nearness ** 1.5 * Math.min(1, fullDistance / listener.distance) ** 0.75;
  // Screen right is (cos, -sin) in (x, z), as `panDelta` moves the camera.
  const right = dx * Math.cos(listener.heading) - dz * Math.sin(listener.heading);
  const pan = Math.max(-1, Math.min(1, right / listener.radius)) * maxPan;
  return { gain, pan: pan === 0 ? 0 : pan, cutoffHz: farHz * (nearHz / farHz) ** gain };
}
