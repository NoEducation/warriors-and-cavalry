// Where a human figure bends. Shared by the parts, the rig that poses them and everything that needs a hand's place.

/**
 * Joint positions in figure space (feet at y = 0, facing +z, x to the figure's left): hip and shoulder heights and
 * their sideways offsets, the waist and neck heights; then, along a hanging limb, the knee below the hip, and the
 * elbow and the hand below the shoulder.
 */
export const PEASANT_JOINTS = Object.freeze({
  hip: 0.4,
  hipSide: 0.05,
  waist: 0.4,
  shoulder: 0.655,
  shoulderSide: 0.115,
  neck: 0.69,
  knee: -0.19,
  elbow: -0.16,
  hand: -0.32,
  /** Everything on the neck (the head and its headgear) is drawn at this scale. */
  headScale: 0.88,
});
