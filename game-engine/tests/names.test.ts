import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import { ANIMAL_KIND_LIST } from '../src/sim/animal-kind';
import { ObjectKind } from '../src/sim/object-kind';
import { RESOURCE_KINDS } from '../src/sim/resource-kind';
import { TileType } from '../src/sim/tiles';
import { UNIT_KIND_LIST } from '../src/sim/unit-kind';

describe('names', () => {
  it('names every kind in both languages', () => {
    for (const m of [EN, PL]) {
      for (const kind of Object.values(ObjectKind)) expect(m.names.objects[kind], String(kind)).toBeTruthy();
      for (const kind of UNIT_KIND_LIST) expect(m.names.units[kind]).toBeTruthy();
      for (const kind of ANIMAL_KIND_LIST) expect(m.names.animals[kind]).toBeTruthy();
      for (const kind of RESOURCE_KINDS) expect(m.names.resources[kind]).toBeTruthy();
      for (const kind of Object.values(TileType)) expect(m.names.terrain[kind]).toBeTruthy();
    }
  });

  it('uses the glossary', () => {
    expect(PL.names.objects[ObjectKind.Keep]).toBe('Twierdza');
    expect(PL.names.objects[ObjectKind.Hovel]).toBe('Chata');
    expect(PL.names.objects[ObjectKind.WoodcutterHut]).toBe('Chata drwala');
    expect(PL.names.objects[ObjectKind.Stockpile]).toBe('Skład');
  });

  it('keeps the English names the game had', () => {
    expect(EN.names.objects[ObjectKind.WoodcutterHut]).toBe("Woodcutter's hut");
    expect(EN.names.terrain[TileType.Water]).toBe('Water');
    expect(RESOURCE_KINDS.map((k) => EN.names.resources[k])).toEqual(['wood', 'stone', 'food', 'iron', 'swords', 'armour']);
  });
});
