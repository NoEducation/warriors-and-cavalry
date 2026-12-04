import { describe, expect, it } from 'vitest';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { buildingInfoLines, type BuildingInfoView } from '../src/ui/building-text';

const base: Omit<BuildingInfoView, 'kind'> = {
  hitPoints: null,
  production: null,
  population: { count: 3, housing: 8 },
  soldiers: { count: 1, room: 5 },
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
    expect(lines).toEqual(['Health 40/80', 'Makes 4 wood every 10 s', 'Worker: working · 25%']);
  });

  it('explains a building that has no peasant', () => {
    const lines = buildingInfoLines({ ...base, kind: ObjectKind.Quarry, production: { status: 'noWorker', progress: 0, cycleTicks: 150 } });
    expect(lines).toEqual(['Makes 16 stone every 15 s', 'Worker: no worker', 'Needs a peasant: build more housing']);
  });

  it('shows housing for a Hovel and the peasant count', () => {
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Hovel })).toEqual(['Houses 4 · Peasants 3/8']);
  });

  it('shows storage and soldier room', () => {
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Stockpile })[0]).toMatch(/^Stores \d+ wood/);
    expect(buildingInfoLines({ ...base, kind: ObjectKind.Barracks })).toContain('Room for 8 soldiers');
  });
});
