import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { buildingInfoLines as linesOf, type BuildingInfoView } from '../src/ui/building-text';

/** The panel's lines for `view` in English. */
function buildingInfoLines(view: BuildingInfoView): string[] {
  return linesOf(view).map((line) => line.text(EN));
}

const base: Omit<BuildingInfoView, 'kind'> = {
  hitPoints: null,
  production: null,
  population: { count: 3, housing: 8 },
  soldiers: { count: 1, room: 100 },
  enemy: false,
};

describe('buildingInfoLines', () => {
  it('an enemy building shows only its health', () => {
    const max = OBJECT_KINDS[ObjectKind.Barracks].hitPoints;
    const lines = buildingInfoLines({ ...base, kind: ObjectKind.Barracks, enemy: true, hitPoints: { current: max, max } });
    expect(lines).toEqual([`Health ${max}/${max}`]);
  });

  it('shows a working woodcutter: health, output, worker and progress', () => {
    const lines = buildingInfoLines({
      ...base,
      kind: ObjectKind.WoodcutterHut,
      hitPoints: { current: 40, max: 80 },
      production: { status: 'working', progress: 25, cycleTicks: 100 },
    });
    expect(lines).toEqual(['Health 40/80', 'Makes 3 wood every 10 s', 'Worker: working · 25%']);
  });

  it('explains a building that has no peasant', () => {
    const lines = buildingInfoLines({ ...base, kind: ObjectKind.Quarry, production: { status: 'noWorker', progress: 0, cycleTicks: 150 } });
    expect(lines).toEqual(['Makes 6 stone every 15 s', 'Worker: no worker', 'Needs a peasant: build more housing']);
  });

  it('explains a building whose worker was killed', () => {
    const lines = buildingInfoLines({ ...base, kind: ObjectKind.Quarry, production: { status: 'workplaceDangerous', progress: 0, cycleTicks: 150 } });
    expect(lines.slice(1)).toEqual(['Worker: too dangerous', 'Its worker was killed: the next one waits a while']);
  });

  it('shows housing for a Hovel and the peasant count', () => {
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Hovel })).toEqual(['Houses 4 · Peasants 3/8']);
  });

  it('shows storage and previews the keep upgrade', () => {
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Keep })[1]).toMatch(/^Stores \d+ wood/);
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Barracks })).toEqual([]);
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Keep })).toContain('Soldiers 100 → 150');
  });

  it('says it all in Polish too', () => {
    const lines = linesOf({
      ...base,
      kind: ObjectKind.WoodcutterHut,
      hitPoints: { current: 40, max: 80 },
      production: { status: 'noWorker', progress: 0, cycleTicks: 100 },
    }).map((line) => line.text(PL));
    expect(lines).toEqual([
      'Wytrzymałość 40/80',
      'Wytwarza 3 drewna co 10 s',
      'Pracownik: brak pracownika',
      'Potrzebny chłop: zbuduj więcej chat',
    ]);
    expect(linesOf({ ...base, kind: ObjectKind.Keep }).map((line) => line.text(PL))).toContain('Żołnierze 100 → 150');
  });
});
