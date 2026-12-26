import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { OuterWard } from '../src/ai/outer-ward';
import { wardWork } from '../src/ai/ward-builder';
import type { EconomyView } from '../src/sim/economy';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { ResourceKind } from '../src/sim/resource-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { warWorld } from './match-world';

const BOX = { x0: 86, y0: 84, x1: 105, y1: 103 };
const TILES = Array.from({ length: 14 }, (_, i) => ({ tx: 87 + i, ty: 84 }));
const TOWER = { type: 'piece', kind: ObjectKind.Tower, tx: 85, ty: 83 } as const;
const WARD = new OuterWard(BOX, [TOWER, { type: 'run', tiles: TILES }], []);
const TOWER_STONE = OBJECT_KINDS[ObjectKind.Tower].cost[ResourceKind.Stone];

/** Slot 1's stores with `stone` above the ward's reserve. */
function stores(world: World, stone: number): EconomyView {
  const economy = world.economyOf(1)!;
  return Object.assign(Object.create(economy) as EconomyView, {
    amount: (kind: ResourceKind) => (kind === ResourceKind.Stone ? stone + AI_CONFIG.wardStoneReserve : economy.amount(kind)),
  });
}

describe('wardWork', () => {
  it('waits until a piece can be paid without touching the reserve, then places it', () => {
    const world = warWorld();
    expect(wardWork(world, 1, stores(world, TOWER_STONE - 1), WARD)).toBe('waiting');
    expect(wardWork(world, 1, stores(world, TOWER_STONE), WARD)).toEqual({ type: 'placeBuilding', kind: ObjectKind.Tower, tx: 85, ty: 83 });
  });

  it('walls a stretch at a time, passes over a tree on it, and is done once only that is left', () => {
    const world = warWorld();
    world.spawn(ObjectKind.Tree, 89, 84);
    const lines: number[] = [];
    for (let i = 0; i < 10; i++) {
      const work = wardWork(world, 1, stores(world, 100), WARD);
      if (work === 'done') break;
      expect(work).not.toBe('waiting');
      if (typeof work === 'string') continue;
      if (work.type === 'placeWallLine') lines.push(work.toTx - work.fromTx + 1);
      expect(world.apply(work, 1)).toMatchObject({ ok: true });
    }
    expect(lines).toEqual([2, 10, 1]);
    expect(wardWork(world, 1, stores(world, 100), WARD)).toBe('done');
  });

  it('waits while an enemy stands by', () => {
    const world = warWorld();
    world.spawnUnit(0, UnitKind.Spearman, 88, 82);
    expect(wardWork(world, 1, stores(world, 100), WARD)).toBe('waiting');
  });
});
