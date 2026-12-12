import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { FlankPlan } from '../src/ai/flank-plan';
import { centreOf, rallyPoint } from '../src/ai/rally-point';
import { readRealm } from '../src/ai/realm-snapshot';
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import { resources } from '../src/sim/resource-kind';
import type { TileCoord } from '../src/sim/tile-coord';
import { TileType } from '../src/sim/tiles';
import { UnitKind } from '../src/sim/unit-kind';
import type { UnitView } from '../src/sim/unit-view';
import { World } from '../src/sim/world';
import type { WorldCommand } from '../src/sim/world-command';
import { MATCH_SIZE, openSlot, openSlotZero, warSetup, warWorld } from './match-world';

/** Spawns `count` slot-1 Spearmen on the walkable tiles nearest `at`; returns them, ascending id. */
function spawnAround(world: World, at: TileCoord, count: number): UnitView[] {
  const out: UnitView[] = [];
  for (let ring = 0; out.length < count && ring < 10; ring++) {
    for (let ty = at.ty - ring; ty <= at.ty + ring; ty++) {
      for (let tx = at.tx - ring; tx <= at.tx + ring; tx++) {
        if (Math.max(Math.abs(tx - at.tx), Math.abs(ty - at.ty)) !== ring) continue;
        if (out.length < count && world.isWalkable(tx, ty)) out.push(world.spawnUnit(1, UnitKind.Spearman, tx, ty));
      }
    }
  }
  return out;
}

/**
 * A war world, both openings done, with a lake at tx 8..21, ty 26..38 west of slot 0's Keep and a Grass island at
 * tx 14..18, ty 30..34 in it: slot 1's flank point (16, 32) lies on the island, which no soldier can reach.
 */
function lakeWorld(): World {
  const tiles = new Uint8Array(MATCH_SIZE * MATCH_SIZE).fill(TileType.Grass);
  const paint = (x0: number, x1: number, y0: number, y1: number, type: TileType): void => {
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) tiles[ty * MATCH_SIZE + tx] = type;
  };
  paint(8, 21, 26, 38, TileType.Water);
  paint(14, 18, 30, 34, TileType.Grass);
  const heights = new Float32Array((MATCH_SIZE + 1) * (MATCH_SIZE + 1));
  const map = new GameMap(MATCH_SIZE, MATCH_SIZE, 1, heights, tiles);
  const world = openSlotZero(new World(map, new Economy(resources(100, 100, 100)), warSetup()));
  openSlot(world, 1);
  return world;
}

describe('FlankPlan', () => {
  it('split alternates ids in ascending order, the lowest to the main group', () => {
    const units = [12, 3, 9, 5, 8].map((id) => ({ id }) as UnitView);
    const split = new FlankPlan(0, false).split(units);
    expect(split.main).toEqual([3, 8, 12]);
    expect(split.flank).toEqual([5, 9]);
  });

  it('puts the flank point about flankDistance tiles from the enemy Keep, on the left seen from the own Keep', () => {
    const world = warWorld();
    const snapshot = readRealm(world, 1);
    const point = new FlankPlan(0, false).flankPoint(world, snapshot)!;
    const own = centreOf(snapshot.keep!);
    const enemy = centreOf(snapshot.enemyKeep!);
    const [dx, dy] = [enemy.tx - own.tx, enemy.ty - own.ty];
    const [px, py] = [point.tx - enemy.tx, point.ty - enemy.ty];
    expect(Math.abs(Math.sqrt(px * px + py * py) - AI_CONFIG.flankDistance)).toBeLessThanOrEqual(1);
    // Facing north-west from slot 1's Keep (ty grows southward), the left hand points south-west.
    expect(dx * py - dy * px).toBeLessThan(0);
    expect(point).toEqual({ tx: enemy.tx - 8, ty: enemy.ty + 8 });
  });

  it('stages the main half on the line between the Keeps, flankDistance tiles before the enemy Keep', () => {
    const world = warWorld();
    const snapshot = readRealm(world, 1);
    const enemy = centreOf(snapshot.enemyKeep!);
    expect(new FlankPlan(0, false).frontPoint(world, snapshot)).toEqual({ tx: enemy.tx + 8, ty: enemy.ty + 8 });
  });

  it('strikes at once when the flank finds no way to its point, well before flankWaitTicks', () => {
    const world = lakeWorld();
    const plan = new FlankPlan(world.tickCount, false);
    const point = plan.flankPoint(world, readRealm(world, 1))!;
    expect(point.tx >= 14 && point.tx <= 18 && point.ty >= 30 && point.ty <= 34).toBe(true);
    const front = plan.frontPoint(world, readRealm(world, 1))!;
    const { main, flank } = plan.split(spawnAround(world, rallyPoint(world, readRealm(world, 1))!, 8));
    const start = world.tickCount;
    const given: { tick: number; command: WorldCommand }[] = [];
    for (let i = 0; i < 200 && plan.staging; i++) {
      for (const command of plan.commands(world, readRealm(world, 1), world.tickCount)) {
        given.push({ tick: world.tickCount, command });
        expect(world.apply(command, 1).ok).toBe(true);
      }
      for (let t = 0; t < 10 && plan.staging; t++) world.tick();
    }
    expect(given.slice(0, 2).map((g) => g.command)).toEqual([
      { type: 'orderMove', unitIds: main, tx: front.tx, ty: front.ty },
      { type: 'orderMove', unitIds: flank, tx: point.tx, ty: point.ty },
    ]);
    const strikes = given.filter((g) => g.command.type === 'orderAttack');
    expect(strikes.length).toBe(2);
    const strikeTick = strikes[0]!.tick;
    expect(strikeTick - start).toBeLessThan(AI_CONFIG.flankWaitTicks / 2);
    expect(given.filter((g) => g.tick < strikeTick).every((g) => g.command.type === 'orderMove')).toBe(true);
    const [onMain, onFlank] = strikes.map((g) => g.command as Extract<WorldCommand, { type: 'orderAttack' }>);
    expect([...onMain!.unitIds]).toEqual(main);
    expect([...onFlank!.unitIds]).toEqual(flank);
    expect(world.objectById(onFlank!.targetObjectId!)?.owner).toBe(0);
    expect(plan.takeMainTarget()).toBe(onMain!.targetObjectId);
    expect(plan.takeMainTarget()).toBeNull();
    expect(plan.commands(world, readRealm(world, 1), world.tickCount)).toEqual([]);
  });
});
