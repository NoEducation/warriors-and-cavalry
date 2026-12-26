import { describe, expect, it } from 'vitest';
import { isPlayerCommand, isWorldCommand } from '../src/sim/command-schema';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';

describe('isWorldCommand', () => {
  const wellFormed: unknown[] = [
    { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 3, ty: 4 },
    { type: 'placeBuilding', kind: ObjectKind.Gate, tx: 3, ty: 4, facing: 'east' },
    { type: 'demolish', objectId: 7 },
    { type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 1, fromTy: 2, toTx: 8, toTy: 2 },
    { type: 'trainUnit', barracksId: 5, unitKind: UnitKind.Archer },
    { type: 'orderMove', unitIds: [1, 2], tx: 10, ty: 11 },
    { type: 'orderMove', unitIds: [], tx: 0, ty: 0 },
    { type: 'orderAttack', unitIds: [1], targetUnitId: 9 },
    { type: 'orderAttack', unitIds: [1], targetObjectId: 9 },
  ];
  for (const command of wellFormed) {
    it(`accepts ${JSON.stringify(command)}`, () => {
      expect(isWorldCommand(command)).toBe(true);
    });
  }

  const malformed: unknown[] = [
    null,
    'placeBuilding',
    { type: 'nonsense' },
    { type: 'placeBuilding', kind: 99, tx: 1, ty: 1 },
    { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 1.5, ty: 1 },
    { type: 'placeBuilding', kind: ObjectKind.Gate, tx: 1, ty: 1, facing: 'up' },
    { type: 'demolish', objectId: '7' },
    { type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 1, fromTy: 2, toTx: 4 },
    { type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 1, fromTy: 2, toTx: 4, toTy: Number.NaN },
    { type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 1, fromTy: 2, toTx: 4, toTy: 2 ** 60 },
    { type: 'trainUnit', barracksId: 5, unitKind: 99 },
    { type: 'orderMove', unitIds: [1.5], tx: 1, ty: 1 },
    { type: 'orderMove', unitIds: 1, tx: 1, ty: 1 },
    { type: 'orderMove', unitIds: [1], tx: 1.5, ty: 8 },
    { type: 'orderAttack', unitIds: [1] },
    { type: 'orderAttack', unitIds: [1], targetUnitId: 2, targetObjectId: 3 },
  ];
  for (const command of malformed) {
    it(`rejects ${JSON.stringify(command)}`, () => {
      expect(isWorldCommand(command)).toBe(false);
    });
  }
});

describe('isPlayerCommand', () => {
  it('accepts a slot with a well-formed command', () => {
    expect(isPlayerCommand({ slot: 1, command: { type: 'demolish', objectId: 3 } })).toBe(true);
  });

  it('rejects a fractional slot or a malformed command', () => {
    expect(isPlayerCommand({ slot: 0.5, command: { type: 'demolish', objectId: 3 } })).toBe(false);
    expect(isPlayerCommand({ slot: 1, command: { type: 'demolish' } })).toBe(false);
  });
});
