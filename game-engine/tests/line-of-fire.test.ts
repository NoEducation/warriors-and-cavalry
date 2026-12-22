import { describe, expect, it } from 'vitest';
import { clearShot } from '../src/sim/line-of-fire';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { combatWorld, run } from './combat-world';

/** A `blocks` that blocks exactly the listed tiles. */
function blocking(...tiles: [number, number][]): (tx: number, ty: number) => boolean {
  const set = new Set(tiles.map(([x, y]) => `${x},${y}`));
  return (tx, ty) => set.has(`${tx},${ty}`);
}

describe('clearShot', () => {
  it('is clear over open ground and blocked by a tile on the line', () => {
    expect(clearShot(0, 0, 8, 3, blocking())).toBe(true);
    expect(clearShot(0, 5, 10, 5, blocking([4, 5]))).toBe(false);
  });

  it('never counts the two end tiles', () => {
    expect(clearShot(0, 5, 10, 5, blocking([0, 5], [10, 5]))).toBe(true);
  });

  it('does not slip between two blocked tiles touching at a corner', () => {
    // A diagonal wall (0,0),(1,1),(2,2): a shot across it, between (0,0) and (1,1), is blocked.
    expect(clearShot(-1, 2, 2, -1, blocking([0, 0], [1, 1], [2, 2]))).toBe(false);
  });

  it('is the same both ways', () => {
    const b = blocking([3, 2]);
    expect(clearShot(0, 0, 7, 4, b)).toBe(clearShot(7, 4, 0, 0, b));
  });
});

describe('archers and cover', () => {
  /** A player archer at (5, 10) and a raider spearman at (15, 10) on a flat world; `build` adds cover. */
  function duel(build: (world: World) => void): boolean {
    const world = combatWorld(32);
    build(world);
    const archer = world.spawnUnit(0, UnitKind.Archer, 5, 10).id;
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 15, 10);
    run(world, 1);
    return world.unitById(archer)!.lastStrikeTick >= 0;
  }

  /** A wall running north-south along x = 10. */
  function wall(world: World): void {
    for (let ty = 0; ty < 32; ty++) world.spawn(ObjectKind.Wall, 10, ty);
  }

  it('shoots an enemy in the open', () => {
    expect(duel(() => {})).toBe(true);
  });

  it('cannot shoot through a wall at an enemy behind it', () => {
    expect(duel(wall)).toBe(false);
  });

  it('cannot shoot through a building', () => {
    expect(duel((world) => world.spawn(ObjectKind.Barracks, 9, 9))).toBe(false);
  });

  it('shoots over the walls from a tower', () => {
    const world = combatWorld(32);
    wall(world);
    world.spawn(ObjectKind.Tower, 5, 10);
    const archer = world.spawnUnit(0, UnitKind.Archer, 5, 10).id;
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 15, 10);
    run(world, 1);
    expect(world.unitById(archer)!.lastStrikeTick).toBeGreaterThanOrEqual(0);
  });

  it('shoots an enemy standing up on a wall walk', () => {
    const world = combatWorld(32);
    wall(world);
    const archer = world.spawnUnit(0, UnitKind.Archer, 5, 10).id;
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 10, 10);
    run(world, 1);
    expect(world.unitById(archer)!.lastStrikeTick).toBeGreaterThanOrEqual(0);
  });
});
