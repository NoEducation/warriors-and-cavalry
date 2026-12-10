// Where a sound sits for the listener: how loud with distance from the camera's focus, and how far left or right.
import type { GroundSpot } from './sound-event';

/** The listener: the point the camera looks at, how far it hears, and the camera's heading (`CameraRig.heading`). */
export interface Listener {
  readonly x: number;
  readonly z: number;
  /** Tiles from the focus at which a sound fades to silence. */
  readonly radius: number;
  /** Radians; at 0 screen right is +x, growing counter-clockwise seen from above. */
  readonly heading: number;
}

/** How loud (0..1) and where between the left (-1) and right (+1) speaker a sound plays. */
export interface SoundPlacement {
  readonly gain: number;
  readonly pan: number;
}

/**
 * Places a sound made at `at` for `listener`: full at the focus, fading linearly to silence at `radius`, panned by
 * how far it lies to the screen's right or left. A sound heard everywhere (`at` null) plays full and centred.
 */
export function placeSound(at: GroundSpot | null, listener: Listener): SoundPlacement {
  if (!at) return { gain: 1, pan: 0 };
  const dx = at.x - listener.x;
  const dz = at.z - listener.z;
  const gain = Math.max(0, 1 - Math.hypot(dx, dz) / listener.radius);
  // Screen right is (cos, -sin) in (x, z), as `panDelta` moves the camera.
  const right = dx * Math.cos(listener.heading) - dz * Math.sin(listener.heading);
  const pan = Math.max(-1, Math.min(1, right / listener.radius));
  return { gain, pan: pan === 0 ? 0 : pan };
}
