import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { ComputerPlayer } from '../src/ai/computer-player';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { tileInArea } from '../src/sim/home-area';
import type { Level } from '../src/sim/level';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { UnitView } from '../src/sim/unit-view';
import type { World } from '../src/sim/world';
import { aiWorld, runWithComputers } from './ai-world';

/** How many buildings of `kind` slot 1 owns. */
function owned(world: World, kind: ObjectKind): number {
  return [...world.objects()].filter((o) => o.owner === 1 && o.kind === kind).length;
}

/** Slot 1's living soldiers. */
function soldiers(world: World): UnitView[] {
  return [...world.units()].filter((u) => u.owner === 1 && u.hitPoints > 0);
}

/** Soldiers waiting in slot 1's Barracks queues. */
function queued(world: World): number {
  let count = 0;
  for (const o of world.objects()) {
    if (o.owner === 1 && o.kind === ObjectKind.Barracks) count += world.trainingQueue(o.id)?.entries.length ?? 0;
  }
  return count;
}

/** A computer of `level` for slot 1 and the inbox it submits to. */
function computer(level: Level): { player: ComputerPlayer; inbox: LocalInbox } {
  return { player: new ComputerPlayer(1, AI_CONFIG.levels[level], 7), inbox: new LocalInbox() };
}

/** Runs `world` until slot 1 owns `count` Barracks (at most `limit` ticks); throws if it never does. */
function runUntilBarracks(world: World, player: ComputerPlayer, inbox: LocalInbox, count: number, limit: number): void {
  for (let i = 0; i < limit; i += 20) {
    if (owned(world, ObjectKind.Barracks) >= count) return;
    runWithComputers(world, inbox, [player], 20);
  }
  throw new Error(`slot 1 owns ${owned(world, ObjectKind.Barracks)} Barracks after ${limit} ticks`);
}

describe('the computer army', () => {
  it('by tick 6000 owns 2 Barracks and 6+ soldiers, Spearmen at least as many as Archers', () => {
    const world = aiWorld();
    const { player, inbox } = computer('medium');
    runWithComputers(world, inbox, [player], 6000);
    expect(owned(world, ObjectKind.Barracks)).toBe(2);
    const army = soldiers(world);
    expect(army.length).toBeGreaterThanOrEqual(6);
    const spearmen = army.filter((u) => u.kind === UnitKind.Spearman).length;
    expect(spearmen).toBeGreaterThanOrEqual(army.length - spearmen);
  });

  it('raises recruitment by two after the first launch', () => {
    const world = aiWorld();
    // It wants just the army of its first launch, so the match lasts long enough to see it grow.
    const initial = AI_CONFIG.levels.medium.attackMinSoldiers + AI_CONFIG.levels.medium.homeGuard;
    const player = new ComputerPlayer(1, { ...AI_CONFIG.levels.medium, wantedArmy: initial }, 7);
    const inbox = new LocalInbox();
    let launched = false;
    let peak = 0;
    for (let i = 0; i < 9000; i += 20) {
      runWithComputers(world, inbox, [player], 20);
      launched ||= soldiers(world).some((u) => u.order === 'attack');
      peak = Math.max(peak, soldiers(world).length + queued(world));
      expect(peak).toBeLessThanOrEqual(initial + (launched ? AI_CONFIG.waveGrowth : 0));
      if (peak === initial + AI_CONFIG.waveGrowth) break;
    }
    expect(peak).toBe(initial + 2);
  });

  it('attacks an enemy Spearman inside its home area within 2 thinks', () => {
    const world = aiWorld();
    const { player, inbox } = computer('medium');
    runWithComputers(world, inbox, [player], 3000); // an army at home, before the war planner's first attack
    const own = soldiers(world);
    expect(own.length).toBeGreaterThan(0);
    const area = world.homeAreas.find((a) => a.slot === 1)!;
    // A walkable home tile farther than any soldier's sight from all of them, so only an order sends them.
    let spot: { tx: number; ty: number } | null = null;
    for (let ty = area.cy - area.radius; ty <= area.cy + area.radius && spot === null; ty++) {
      for (let tx = area.cx - area.radius; tx <= area.cx + area.radius && spot === null; tx++) {
        if (!tileInArea(area, tx, ty) || !world.isWalkable(tx, ty)) continue;
        if (own.every((u) => Math.max(Math.abs(u.tx - tx), Math.abs(u.ty - ty)) > 18)) spot = { tx, ty };
      }
    }
    expect(spot).not.toBeNull();
    const enemy = world.spawnUnit(0, UnitKind.Spearman, spot!.tx, spot!.ty);
    runWithComputers(world, inbox, [player], 2 * AI_CONFIG.levels.medium.thinkTicks);
    expect(soldiers(world).some((u) => u.target?.type === 'unit' && u.target.id === enemy.id)).toBe(true);
  });

  it('easy does not rebuild a demolished Barracks', () => {
    const world = aiWorld();
    const { player, inbox } = computer('easy');
    runUntilBarracks(world, player, inbox, 1, 9000);
    runWithComputers(world, inbox, [player], AI_CONFIG.levels.easy.thinkTicks); // a think sees it standing
    const barracks = [...world.objects()].find((o) => o.owner === 1 && o.kind === ObjectKind.Barracks)!;
    expect(world.apply({ type: 'demolish', objectId: barracks.id }, 1).ok).toBe(true);
    runWithComputers(world, inbox, [player], 1800);
    expect(owned(world, ObjectKind.Barracks)).toBe(0);
  });

  it('medium rebuilds a demolished Barracks within 1500 ticks', () => {
    const world = aiWorld();
    const { player, inbox } = computer('medium');
    runUntilBarracks(world, player, inbox, 2, 9000);
    const barracks = [...world.objects()].find((o) => o.owner === 1 && o.kind === ObjectKind.Barracks)!;
    expect(world.apply({ type: 'demolish', objectId: barracks.id }, 1).ok).toBe(true);
    expect(owned(world, ObjectKind.Barracks)).toBe(1);
    runWithComputers(world, inbox, [player], 1500);
    expect(owned(world, ObjectKind.Barracks)).toBe(2);
  });
});
