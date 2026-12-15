import { expect, it } from 'vitest';
import { UnitLayer } from '../src/render/unit-layer';
import { UnitKind } from '../src/sim/unit-kind';
import { run } from './combat-world';
import { warWorld } from './match-world';

it('draws distinct engines and a stone that outlives its catapult until impact', () => {
  const world = warWorld();
  const layer = new UnitLayer();
  const engine = world.spawnUnit(0, UnitKind.Catapult, 98, 80);
  world.spawnUnit(0, UnitKind.BatteringRam, 92, 80);
  const target = world.objectAt(97, 92)!;
  world.apply({ type: 'orderAttack', unitIds: [engine.id], targetObjectId: target.id });
  world.tick();
  layer.update(world, 0);
  expect(layer.object.getObjectByName('catapult')).toBeDefined();
  expect(layer.object.getObjectByName('battering-ram')).toBeDefined();
  for (let i = 0; i < 3; i++) world.spawnUnit(1, UnitKind.Knight, 98, 79);
  run(world, 5);
  layer.update(world, 0);
  expect(layer.object.getObjectByName('catapult')).toBeUndefined();
  expect(layer.object.getObjectByName('catapult-rock')?.position.y).toBeGreaterThan(3);
  run(world, 5);
  layer.update(world, 0);
  expect(layer.object.getObjectByName('catapult-rock')).toBeUndefined();
  expect(world.buildingHitPoints(target.id)?.current).toBe(30);
  layer.dispose();
});
