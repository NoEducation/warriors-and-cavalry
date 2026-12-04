// Directions on the map in player-facing words and as an on-screen angle. Pure math, no DOM.

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;

/** A compass direction in words. */
export type CompassName = (typeof COMPASS)[number];

/** The nearest of the eight compass directions for the map direction (dx, dy), y growing southward. */
export function compassName(dx: number, dy: number): CompassName {
  // Clockwise from north: north is -y, east is +x.
  const angle = Math.atan2(dx, -dy);
  const index = Math.round(angle / (Math.PI / 4));
  return COMPASS[((index % 8) + 8) % 8];
}

/**
 * The on-screen angle, in degrees clockwise from straight up, of the map direction (dx, dy) seen by a camera turned by
 * `yaw` (`CameraRig.heading`): the camera looks along (-sin yaw, -cos yaw) on the ground, with +x on its right at yaw 0.
 */
export function screenAngleDeg(dx: number, dy: number, yaw: number): number {
  const up = -dx * Math.sin(yaw) - dy * Math.cos(yaw);
  const right = dx * Math.cos(yaw) - dy * Math.sin(yaw);
  return (Math.atan2(right, up) * 180) / Math.PI;
}
