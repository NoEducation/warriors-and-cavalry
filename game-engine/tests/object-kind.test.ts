import { EN } from '../src/i18n/messages';
import { describe, expect, it } from 'vitest';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';

describe('OBJECT_KINDS', () => {
  it('is frozen all the way down: the table, every entry and its cost, storage and production', () => {
    expect(Object.isFrozen(OBJECT_KINDS)).toBe(true);
    for (const kind of Object.values(ObjectKind)) {
      const info = OBJECT_KINDS[kind];
      expect(Object.isFrozen(info), EN.names.objects[kind]).toBe(true);
      expect(Object.isFrozen(info.cost), EN.names.objects[kind]).toBe(true);
      expect(Object.isFrozen(info.storage), EN.names.objects[kind]).toBe(true);
      if (info.production) expect(Object.isFrozen(info.production), EN.names.objects[kind]).toBe(true);
    }
  });
});
