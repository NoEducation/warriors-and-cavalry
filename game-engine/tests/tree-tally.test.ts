import { describe, expect, it } from 'vitest';
import { TreeTally, treeReach } from '../src/ai/tree-tally';
import { ObjectKind } from '../src/sim/object-kind';
import { matchWorld } from './match-world';

describe('TreeTally', () => {
  it('counts the trees in any rectangle of its bounds, and none outside them', () => {
    const world = matchWorld();
    for (const [tx, ty] of [[60, 60], [61, 60], [64, 63], [70, 70]] as const) world.spawn(ObjectKind.Tree, tx, ty);
    const tally = new TreeTally(world, { x0: 58, y0: 58, x1: 66, y1: 66 });
    expect(tally.count({ x0: 58, y0: 58, x1: 66, y1: 66 })).toBe(3);
    expect(tally.count({ x0: 61, y0: 60, x1: 64, y1: 63 })).toBe(2);
    expect(tally.count({ x0: 62, y0: 58, x1: 63, y1: 66 })).toBe(0);
    expect(tally.count({ x0: 0, y0: 0, x1: 127, y1: 127 })).toBe(3); // the tree at (70, 70) is outside the bounds
  });

  it('gives a hut reach of its footprint grown by the radius on every side', () => {
    expect(treeReach(10, 20, 2, 2, 8)).toEqual({ x0: 2, y0: 12, x1: 19, y1: 29 });
  });
});
