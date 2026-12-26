import { describe, expect, it } from 'vitest';
import { commandFailureText } from '../src/game/failure-text';
import { EN, PL } from '../src/i18n/messages';
import { ObjectKind } from '../src/sim/object-kind';
import { resources } from '../src/sim/resource-kind';
import { UnitKind } from '../src/sim/unit-kind';
import { Economy } from '../src/sim/economy';
import { World } from '../src/sim/world';
import { flatMatchMap } from './match-world';

describe('commandFailureText', () => {
  const world = new World(flatMatchMap(), new Economy(resources(0, 0, 0)));

  it('words a placement like the build controller, naming the missing resource', () => {
    const hovel = { type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 1, ty: 1 } as const;
    expect(commandFailureText(world, hovel, 'NotEnoughResources')(EN)).toBe('Cannot build: not enough wood');
    expect(commandFailureText(world, hovel, 'NotEnoughResources')(PL)).toBe('Nie można budować: za mało drewna');
    expect(commandFailureText(world, hovel, 'Occupied')(EN)).toBe('Cannot build: occupied');
    expect(commandFailureText(world, hovel, 'Occupied')(PL)).toBe('Nie można budować: zajęte');
  });

  it('words a wall line, a demolition, training and an order', () => {
    const wall = { type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 1, fromTy: 1, toTx: 3, toTy: 1 } as const;
    expect(commandFailureText(world, wall, 'NotEnoughResources')(EN)).toBe('Cannot build: not enough stone');
    expect(commandFailureText(world, { type: 'demolish', objectId: 4 }, 'UnknownObject')(EN)).toBe('Cannot demolish: nothing here');
    expect(commandFailureText(world, { type: 'demolish', objectId: 4 }, 'UnknownObject')(PL)).toBe('Nie można zburzyć: nic tu nie ma');
    const train = { type: 'trainUnit', barracksId: 4, unitKind: UnitKind.Spearman } as const;
    expect(commandFailureText(world, train, 'NotEnoughResources')(EN)).toBe('Cannot train: not enough food or wood');
    expect(commandFailureText(world, train, 'NotEnoughResources')(PL)).toBe('Nie można szkolić: za mało żywności lub drewna');
    expect(commandFailureText(world, train, 'QueueFull')(EN)).toBe('Cannot train: the queue is full');
    const order = { type: 'orderMove', unitIds: [1], tx: 3, ty: 3 } as const;
    expect(commandFailureText(world, order, 'UnknownUnit')(EN)).toBe('Cannot order: no way there');
    expect(commandFailureText(world, order, 'UnknownUnit')(PL)).toBe('Nie można wydać rozkazu: nie ma tam drogi');
  });
});
