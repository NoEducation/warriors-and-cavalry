import * as THREE from 'three';
import { expect, it } from 'vitest';
import type { TreeLayer } from '../src/render/tree-layer';
import { WorldView } from '../src/render/world-view';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { ALL_SEEN, type Sight } from '../src/sim/sight';
import { UnitKind } from '../src/sim/unit-kind';
import { combatWorld } from './combat-world';

/** How thin the tree next to a raider in a wood is drawn for a player with `sight`. */
function thinnedBy(sight: Sight): number {
  const world = combatWorld(32);
  for (let ty = 8; ty < 24; ty++) for (let tx = 8; tx < 24; tx++) if (tx !== 16 || ty !== 16) world.spawn(ObjectKind.Tree, tx, ty);
  expect(world.applyAdmin({ type: 'placeUnits', owner: RAIDERS, unitKind: UnitKind.Archer, count: 1, tx: 16, ty: 16 }).ok).toBe(true);
  const view = new WorldView();
  view.showWorld(world, undefined, sight);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 1000);
  camera.position.set(16.5, 30, 38);
  camera.lookAt(16.5, 0, 16.5);
  view.look(camera, { x: 16.5, z: 16.5 }, 37);
  view.update(world, 0);
  const { fade } = (view as unknown as { trees: TreeLayer }).trees;
  fade.ease(1);
  const thin = fade.at(16, 17);
  view.dispose();
  return thin;
}

it('thins the trees over an enemy the player sees', () => {
  expect(thinnedBy(ALL_SEEN)).toBe(1);
});

it('never gives away an enemy the player does not see', () => {
  expect(thinnedBy({ ...ALL_SEEN, seesFigure: () => false })).toBe(0);
});
