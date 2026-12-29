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
    expect(lines).toEqual(['Health 40/80', 'Makes 2 wood every 10 s', 'Worker: working · 25%', '']);
  });

  it('explains a building that has no peasant', () => {
    const quarry = { ...base, kind: ObjectKind.Quarry, production: { status: 'noWorker', progress: 0, cycleTicks: 150 } } as const;
    expect(buildingInfoLines({ ...quarry, workerWait: { reason: 'noHousing', ticks: null } }))
      .toEqual(['Makes 4 stone every 15 s', 'Worker: no worker', 'Every home is full: build a Hovel to get a peasant']);
    expect(buildingInfoLines({ ...quarry, workerWait: { reason: 'coming', ticks: 41 } })[2]).toBe('The next peasant leaves the Keep for it in 5 s');
  });

  it('has as many lines with a worker as without one, so the panel does not move', () => {
    const quarry = { ...base, kind: ObjectKind.Quarry } as const;
    const working = buildingInfoLines({ ...quarry, production: { status: 'working', progress: 0, cycleTicks: 150 } });
    const waiting = buildingInfoLines({ ...quarry, production: { status: 'noWorker', progress: 0, cycleTicks: 150 }, workerWait: { reason: 'coming', ticks: 9 } });
    expect(working.length).toBe(waiting.length);
  });

  it('explains a building whose worker was killed', () => {
    const lines = buildingInfoLines({ ...base, kind: ObjectKind.Quarry, production: { status: 'workplaceDangerous', progress: 0, cycleTicks: 150 }, workerWait: { reason: 'dangerous', ticks: 280 } });
    expect(lines.slice(1)).toEqual(['Worker: too dangerous', 'Its peasant was killed. The next one leaves the Keep in 28 s']);
  });

  it('shows housing for a Hovel and the peasant count', () => {
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Hovel })).toEqual(['Houses 4 · Peasants 3/8']);
  });

  it('shows storage and previews the keep upgrade', () => {
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Keep })[1]).toMatch(/^Stores \d+ wood/);
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Keep, stage: 1, level: 1 })[1]).toBe('Stores 750 wood, 750 stone, 1000 food, 500 iron, 100 swords, 100 armour');
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Barracks })).toEqual([]);
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Keep })).toContain('Soldiers 100 → 150');
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Keep })).toContain('Building area, radius in tiles: 48 → 60');
  });

  it('says it all in Polish too', () => {
    const lines = linesOf({
      ...base,
      kind: ObjectKind.WoodcutterHut,
      hitPoints: { current: 40, max: 80 },
      production: { status: 'noWorker', progress: 0, cycleTicks: 100 },
      workerWait: { reason: 'noHousing', ticks: null },
    }).map((line) => line.text(PL));
    expect(lines).toEqual([
      'Wytrzymałość 40/80',
      'Wytwarza 2 drewna co 10 s',
      'Pracownik: brak pracownika',
      'Wszystkie chaty są pełne: zbuduj chatę, aby przyszedł chłop',
    ]);
    expect(linesOf({ ...base, kind: ObjectKind.Keep }).map((line) => line.text(PL))).toContain('Żołnierze 100 → 150');
  });
});
