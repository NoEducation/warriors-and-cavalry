import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { matchWorld, playingWorld } from './match-world';

describe('building owner', () => {
  it('places a building owned by the home slot', () => {
    const world = playingWorld();
    const result = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 32, ty: 32 });
    if (!result.ok || !('object' in result)) throw new Error('not placed');
    expect(result.object.owner).toBe(0);
  });

  it('trees have no owner', () => {
    const world = matchWorld(null);
    expect(world.spawn(ObjectKind.Tree, 10, 10).owner).toBeUndefined();
  });

  it('spawned buildings belong to slot 0', () => {
    const world = matchWorld(null);
    expect(world.spawn(ObjectKind.Keep, 10, 10).owner).toBe(0);
  });

  it('objectById returns the owner', () => {
    const world = matchWorld(null);
    const { id } = world.spawn(ObjectKind.Keep, 10, 10);
    expect(world.objectById(id)?.owner).toBe(0);
  });

  it('wall pieces belong to slot 0', () => {
    const world = playingWorld();
    world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 40, fromTy: 40, toTx: 42, toTy: 40 });
    expect(world.objectAt(41, 40)?.owner).toBe(0);
  });
});
