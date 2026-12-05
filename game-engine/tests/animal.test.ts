import { describe, expect, it } from 'vitest';
import { Animal } from '../src/sim/animal';
import { ANIMAL_KIND_LIST, ANIMAL_KINDS, AnimalKind } from '../src/sim/animal-kind';

describe('Animal', () => {
  it('ANIMAL_KINDS is frozen, and wolves roam wider and are shyer than deer', () => {
    expect(Object.isFrozen(ANIMAL_KINDS)).toBe(true);
    expect(Object.isFrozen(ANIMAL_KINDS[AnimalKind.Deer])).toBe(true);
    expect(ANIMAL_KIND_LIST).toEqual([AnimalKind.Deer, AnimalKind.Wolf]);
    expect(ANIMAL_KINDS[AnimalKind.Wolf].roamRadius).toBeGreaterThan(ANIMAL_KINDS[AnimalKind.Deer].roamRadius);
    expect(ANIMAL_KINDS[AnimalKind.Wolf].shyness).toBeGreaterThan(ANIMAL_KINDS[AnimalKind.Deer].shyness);
  });

  it('a new animal stands still on its tile with its goal there', () => {
    const animal = new Animal(5, AnimalKind.Deer, 5, 3, 4);
    expect([animal.tx, animal.ty, animal.nextTx, animal.nextTy]).toEqual([3, 4, 3, 4]);
    expect([animal.goalTx, animal.goalTy]).toEqual([3, 4]);
    expect(animal.restTicks).toBe(0);
    expect(animal.failures).toBe(0);
    expect(animal.walkDone).toBe(true);
  });

  it('walks a path tile by tile', () => {
    const animal = new Animal(1, AnimalKind.Wolf, 1, 0, 0);
    animal.startWalk([{ tx: 1, ty: 0 }]);
    expect(animal.walkDone).toBe(false);
    animal.stepToNextTile(6);
    for (let i = 0; i < 6; i++) animal.advanceStep();
    expect([animal.tx, animal.ty]).toEqual([1, 0]);
    expect(animal.walkDone).toBe(true);
  });

  it('isLeader only when groupId equals id', () => {
    expect(new Animal(2, AnimalKind.Deer, 2, 0, 0).isLeader).toBe(true);
    expect(new Animal(3, AnimalKind.Deer, 2, 0, 0).isLeader).toBe(false);
  });
});
