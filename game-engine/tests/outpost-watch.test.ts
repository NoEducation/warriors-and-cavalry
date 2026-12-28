import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { OutpostWatch } from '../src/ai/outpost-watch';
import { readRealm } from '../src/ai/realm-snapshot';
import { WarPlanner } from '../src/ai/war-planner';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import type { WorldCommand } from '../src/sim/world-command';
import { aiWorld } from './ai-world';
import { openSlot } from './match-world';

const hard = AI_CONFIG.levels.hard;
const NOBODY: ReadonlySet<number> = new Set();

/** Slot 1's Quarry on the far quarry ground, and `soldiers` Spearmen of it by its Keep. */
function outpostWorld(soldiers: number): World {
  const world = aiWorld({ farQuarry: true });
  openSlot(world, 1);
  const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.Quarry, tx: 111, ty: 41 }, 1);
  expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
  for (let i = 0; i < soldiers; i++) world.spawnUnit(1, UnitKind.Spearman, 100 + i, 110);
  return world;
}

/** One think of `watch`, its commands applied. */
function think(watch: OutpostWatch, world: World, group = NOBODY, posted = NOBODY, threatened = false): WorldCommand[] {
  const commands = watch.commands(world, readRealm(world, 1), hard, null, group, posted, threatened);
  for (const command of commands) expect(world.apply(command, 1).ok).toBe(true);
  return commands;
}

describe('OutpostWatch', () => {
  it('posts the home guard beside the mine, off the mine ground, and leaves them there', () => {
    const world = outpostWorld(hard.attackMinSoldiers + hard.homeGuard);
    const watch = new OutpostWatch();
    expect(think(watch, world)).toHaveLength(hard.homeGuard);
    expect(watch.guards.size).toBe(hard.homeGuard);
    for (let i = 0; i < 900; i++) world.tick();
    for (const id of watch.guards) {
      const { tx, ty } = world.unitById(id)!;
      expect(world.map.tileAt(tx, ty)).not.toBe(TileType.Quarry);
      expect(Math.max(Math.abs(tx - 112), Math.abs(ty - 42))).toBeLessThanOrEqual(8);
    }
    expect(think(watch, world)).toEqual([]);
  });

  it('spares nobody an attack needs, and counts the tower Archers out', () => {
    const watch = new OutpostWatch();
    think(watch, outpostWorld(hard.attackMinSoldiers));
    expect(watch.guards.size).toBe(0);
    const world = outpostWorld(hard.attackMinSoldiers + hard.homeGuard + 1);
    const posted = new Set(readRealm(world, 1).soldiers.slice(0, 3).map(({ id }) => id));
    const other = new OutpostWatch();
    think(other, world, NOBODY, posted);
    expect(other.guards.size).toBe(2);
    for (const id of posted) expect(other.guards.has(id)).toBe(false);
  });

  it('sends everyone but the attack group at an enemy by the mine, and calls them off when it is gone', () => {
    const world = outpostWorld(6);
    const [away] = readRealm(world, 1).soldiers;
    const foe = world.spawnUnit(0, UnitKind.Spearman, 112, 30);
    const watch = new OutpostWatch();
    const commands = think(watch, world, new Set([away!.id]));
    expect(commands).toEqual([{ type: 'orderAttack', unitIds: [...watch.helpers], targetUnitId: foe.id }]);
    expect(watch.helpers.size).toBe(5);
    expect(watch.helpers.has(away!.id)).toBe(false);
    expect(think(watch, world, new Set([away!.id]))).toEqual([]); // they are on their way
    const back = think(watch, world, new Set([away!.id]), NOBODY, true); // an enemy at home comes first
    expect(back).toMatchObject([{ type: 'orderMove' }]);
    expect(watch.helpers.size).toBe(0);
  });

  it('keeps its soldiers home when the enemy is too strong for all of them', () => {
    const world = outpostWorld(2);
    for (let i = 0; i < 8; i++) world.spawnUnit(0, UnitKind.Knight, 108 + i, 30);
    const watch = new OutpostWatch();
    expect(think(watch, world)).toEqual([]);
    expect(watch.helpers.size).toBe(0);
  });

  it('has its guards counted as the home guard: the war planner gathers the others and leaves them be', () => {
    const world = outpostWorld(hard.attackMinSoldiers + hard.homeGuard);
    const watch = new OutpostWatch();
    think(watch, world);
    const commands = new WarPlanner(NOBODY, watch).plan(world, readRealm(world, 1), hard);
    const moved = commands.flatMap((command) => (command.type === 'orderMove' ? command.unitIds : []));
    expect(moved).toHaveLength(hard.attackMinSoldiers);
    expect(moved.some((id) => watch.guards.has(id))).toBe(false);
  });
});
