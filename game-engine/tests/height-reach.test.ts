import { describe, expect, it } from 'vitest';
import { reachFor } from '../src/sim/battlefield';
import { COMBAT_CONFIG } from '../src/sim/combat-config';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { STAND_HEIGHTS } from '../src/sim/stand-height';
import { TileType } from '../src/sim/tiles';
import { RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import { World } from '../src/sim/world';
import { run } from './combat-world';

describe('reachFor', () => {
  it('gives an Archer more reach the farther it stands above its target, growing ever slower', () => {
    expect(reachFor(UnitKind.Archer, 0)).toBe(12);
    expect(reachFor(UnitKind.Archer, -3)).toBe(12); // shooting uphill costs nothing, gains nothing
    expect(reachFor(UnitKind.Archer, STAND_HEIGHTS.wallWalk)).toBe(20);
    expect(reachFor(UnitKind.Archer, STAND_HEIGHTS.towerTop)).toBe(24);
    expect(reachFor(UnitKind.Archer, STAND_HEIGHTS.keepTowerRoof)).toBe(26);
    expect(reachFor(UnitKind.Archer, 100)).toBe(12 + COMBAT_CONFIG.heightReachMax);
  });

  it('leaves a Spearman striking only beside it', () => {
    expect(reachFor(UnitKind.Spearman, 5)).toBe(1);
  });
});

describe('archers on high ground', () => {
  /** A 40 x 40 grass world, the west half (corners x <= 10) raised `rise` high. */
  function plateau(rise: number): World {
    const heights = new Float32Array(41 * 41);
    for (let cy = 0; cy <= 40; cy++) for (let cx = 0; cx <= 10; cx++) heights[cy * 41 + cx] = rise;
    return new World(new GameMap(40, 40, 1, heights, new Uint8Array(40 * 40).fill(TileType.Grass)));
  }

  it('shoots farther from a hill than on flat ground: 2 up reaches 22', () => {
    const world = plateau(2);
    const archer = world.spawnUnit(0, UnitKind.Archer, 5, 20).id;
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 27, 20);
    run(world, 1);
    expect(world.unitById(archer)!.lastStrikeTick).toBeGreaterThanOrEqual(0);
  });

  it('does not shoot past its calculated reach', () => {
    const world = plateau(2);
    const archer = world.spawnUnit(0, UnitKind.Archer, 5, 20).id;
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 28, 20);
    run(world, 1);
    expect(world.unitById(archer)!.lastStrikeTick).toBe(-1);
  });

  it('reaches less far at a raider up on a wall than at one on the ground beside it', () => {
    const world = plateau(0);
    world.spawn(ObjectKind.Tower, 4, 4);
    world.spawn(ObjectKind.Wall, 25, 4);
    const archer = world.spawnUnit(0, UnitKind.Archer, 4, 4).id;
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 25, 4); // 21 away, 1.35 below: reach 20
    run(world, 1);
    expect(world.unitById(archer)!.lastStrikeTick).toBe(-1);
  });
});
