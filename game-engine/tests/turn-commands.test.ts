import { describe, expect, it } from 'vitest';
import { wellFormedTurn } from '../src/multiplayer/turn-commands';
import { ObjectKind } from '../src/sim/object-kind';

describe('wellFormedTurn', () => {
  it('keeps well-formed commands in order and drops the rest', () => {
    const place = { type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 1, ty: 2 };
    const demolish = { type: 'demolish', objectId: 7 };
    const result = wellFormedTurn({
      matchId: 'm',
      number: 4,
      commands: [
        { slot: 0, command: place },
        { slot: 1, command: { type: 'nuke' } },
        { slot: 1, command: demolish },
      ],
    });
    expect(result.turn).toEqual({ number: 4, commands: [{ slot: 0, command: place }, { slot: 1, command: demolish }] });
    expect(result.dropped).toBe(1);
  });

  it('drops nothing from a turn of well-formed commands', () => {
    const result = wellFormedTurn({ matchId: 'm', number: 0, commands: [] });
    expect(result).toEqual({ turn: { number: 0, commands: [] }, dropped: 0 });
  });
});
