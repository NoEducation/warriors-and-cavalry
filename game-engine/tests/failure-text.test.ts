import { describe, expect, it } from 'vitest';
import { commandFailureText } from '../src/game/failure-text';
import { ObjectKind } from '../src/sim/object-kind';
import { resources } from '../src/sim/resource-kind';
import { UnitKind } from '../src/sim/unit-kind';
import { Economy } from '../src/sim/economy';
import { World } from '../src/sim/world';
import { flatMatchMap } from './match-world';

describe('commandFailureText', () => {
  const world = new World(flatMatchMap(), new Economy(resources(0, 0, 0)));

  it('words a placement like the build controller, naming the missing resource', () => {
    expect(commandFailureText(world, { type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 1, ty: 1 }, 'NotEnoughResources')).toBe(
      'Cannot build: not enough wood',
    );
    expect(commandFailureText(world, { type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 1, ty: 1 }, 'Occupied')).toBe('Cannot build: occupied');
  });

  it('words a wall line, a demolition, training and an order', () => {
    expect(commandFailureText(world, { type: 'placeWallLine', fromTx: 1, fromTy: 1, toTx: 3, toTy: 1 }, 'NotEnoughResources')).toBe(
      'Cannot build: not enough stone',
    );
    expect(commandFailureText(world, { type: 'demolish', objectId: 4 }, 'UnknownObject')).toBe('Cannot demolish: nothing here');
    expect(commandFailureText(world, { type: 'trainUnit', barracksId: 4, unitKind: UnitKind.Spearman }, 'NotEnoughResources')).toBe(
      'Cannot train: not enough food or wood',
    );
    expect(commandFailureText(world, { type: 'trainUnit', barracksId: 4, unitKind: UnitKind.Spearman }, 'QueueFull')).toBe(
      'Cannot train: the queue is full',
    );
    expect(commandFailureText(world, { type: 'orderMove', unitIds: [1], tx: 3, ty: 3 }, 'UnknownUnit')).toBe('Cannot order: no way there');
  });
});
