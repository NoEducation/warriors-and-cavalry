import { describe, expect, it } from 'vitest';
import { torchSpots, WALL_TORCH_STEP } from '../src/render/night/torch-spots';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';

const BUILDINGS = Object.values(ObjectKind).filter((kind) => OBJECT_KINDS[kind].buildable);

describe('torchSpots', () => {
  it('gives every kind of building but a thin wall at least one torch', () => {
    for (const kind of BUILDINGS) {
      if (kind === ObjectKind.ThinWall) continue;
      expect(torchSpots({ kind, tx: 0, ty: 0 }, ['north']).length, `kind ${kind}`).toBeGreaterThan(0);
    }
  });

  it('lights a long wall on every fourth piece, on its open sides in turn', () => {
    const row = Array.from({ length: 16 }, (_, tx) => torchSpots({ kind: ObjectKind.Wall, tx, ty: 0 }, ['north', 'south']));
    expect(row.filter((spots) => spots.length > 0)).toHaveLength(16 / WALL_TORCH_STEP);
    expect(row.flat().map((spot) => spot.side)).toEqual(['north', 'south', 'north', 'south']);
    expect(torchSpots({ kind: ObjectKind.Wall, tx: 4, ty: 0 }, [])).toEqual([]);
  });

  it("puts a gate's torches on the faces its passage opens to", () => {
    const sides = (facing: 'north' | 'east'): string[] => torchSpots({ kind: ObjectKind.Gate, tx: 0, ty: 0, facing }).map((s) => s.side);
    expect(new Set(sides('north'))).toEqual(new Set(['north', 'south']));
    expect(new Set(sides('east'))).toEqual(new Set(['east', 'west']));
  });
});
