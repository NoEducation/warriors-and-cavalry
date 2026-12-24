// Tunable path-finding numbers.

/**
 * Step costs are integers (straight 10, diagonal 14 ~ 10·√2, a climb inside a tower or keep as long as it takes); `maxExpanded` caps one search's work, and
 * `treeSearchMaxExpanded` limits the local tree search and each tick of the wider search.
 */
export const PATH_CONFIG = Object.freeze({
  maxExpanded: 65536,
  /** Try these nearby trees first, so local trips can finish started trees and use a single short route search. */
  localTreeRadius: 8,
  treeSearchMaxExpanded: 4096,
  straightCost: 10,
  diagonalCost: 14,
  /** `climbStepTicks` over `straightStepTicks`, so nobody crosses a keep's roof to save a few steps round it. */
  climbCost: 50,
});
