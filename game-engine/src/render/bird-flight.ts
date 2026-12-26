// Flock placement and flight maths for the birds that circle over the forests. Render-only: nothing here touches the
// simulation state, so it may use any Math.
import * as THREE from 'three';
import { hash2 } from '../sim/rng';
import { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';

export const BIRD_CONFIG = Object.freeze({
  treesPerFlock: 400,
  minFlocks: 2,
  maxFlocks: 8,
  minBirds: 4,
  maxBirds: 8,
  /** Height above the ground of a bird in flight. */
  cruiseHeight: 6,
  /** Height above the ground of a settled bird: the treetops (most trees stand 2 to 4.5 tall). */
  perchHeight: 3.2,
  circleRadius: 3,
  wanderRadius: 10,
  cycleSeconds: 40,
  perchSeconds: 8,
  /** Seconds a bird takes to glide down to the treetops, and to lift off again. */
  glideSeconds: 3,
  flapHz: 3,
  color: 0x2a2a2e,
});

export interface FlockPlan {
  /** World position of the tree the flock settles over. */
  readonly x: number;
  readonly z: number;
  /** Ground height at that tree. */
  readonly ground: number;
  readonly birds: number;
  /** Where in its cycle the flock starts, in [0, 1). */
  readonly phase: number;
}

/** Plans the flocks of `world` from the map seed, over tree tiles in object id order; none when there are no trees. */
export function planFlocks(world: World): FlockPlan[] {
  const c = BIRD_CONFIG;
  const trees: { tx: number; ty: number }[] = [];
  for (const o of world.objects()) if (o.kind === ObjectKind.Tree) trees.push(o);
  if (trees.length === 0) return [];
  const count = Math.min(c.maxFlocks, Math.max(c.minFlocks, Math.floor(trees.length / c.treesPerFlock)));
  const seed = world.map.seed;
  const plans: FlockPlan[] = [];
  for (let i = 0; i < count; i++) {
    const tree = trees[Math.floor(hash2(seed, i, 1) * trees.length)];
    plans.push({
      x: tree.tx + 0.5,
      z: tree.ty + 0.5,
      ground: world.map.tileHeight(tree.tx, tree.ty),
      birds: c.minBirds + Math.floor(hash2(seed, i, 2) * (c.maxBirds - c.minBirds + 1)),
      phase: hash2(seed, i, 3),
    });
  }
  return plans;
}

/** Sets `out` to where bird `bird` of `plan` is at `time` seconds and returns its wing flap angle in radians. */
export function birdPosition(plan: FlockPlan, bird: number, time: number, out: THREE.Vector3): number {
  const c = BIRD_CONFIG;
  const u = (time + plan.phase * c.cycleSeconds) % c.cycleSeconds;
  const settle =
    u < c.perchSeconds ? Math.min(1, u / c.glideSeconds, (c.perchSeconds - u) / c.glideSeconds) : 0;
  const w = settle * settle * (3 - 2 * settle);
  const wander = plan.phase * 100;
  // The flock's centre drifts away from its tree only between perches, so a bird never has far to glide down.
  const reach = Math.sin((Math.PI * u) / c.cycleSeconds) ** 4;
  const cx = plan.x + c.wanderRadius * reach * Math.sin(time * 0.07 + wander);
  const cz = plan.z + c.wanderRadius * reach * Math.cos(time * 0.05 + wander * 1.3);
  const angle = time * 0.7 + bird * 2.1;
  const radius = c.circleRadius * (0.7 + 0.3 * Math.sin(bird * 1.7));
  const flyY = plan.ground + c.cruiseHeight + 0.4 * Math.sin(time * 0.9 + bird);
  const perchX = plan.x + 0.4 * Math.cos(bird * 2.4);
  const perchZ = plan.z + 0.4 * Math.sin(bird * 2.4);
  out.set(
    (cx + radius * Math.cos(angle)) * (1 - w) + perchX * w,
    flyY * (1 - w) + (plan.ground + c.perchHeight) * w,
    (cz + radius * Math.sin(angle)) * (1 - w) + perchZ * w,
  );
  if (w >= 1) return 0;
  return (1 - w) * 0.6 * Math.sin(time * c.flapHz * Math.PI * 2 + bird);
}
