import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { AnswerAdvisor, type AnswerPlan } from '../src/ai/answer-advisor';
import { readRealm } from '../src/ai/realm-snapshot';
import type { Economy } from '../src/sim/economy';
import type { Level } from '../src/sim/level';
import { ObjectKind } from '../src/sim/object-kind';
import { RESOURCE_KINDS, ResourceKind, resources } from '../src/sim/resource-kind';
import { TECHNOLOGIES, Technology } from '../src/sim/technology';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { aiWorld } from './ai-world';
import { openSlot } from './match-world';

const { IronMine, Blacksmith, Armourer, Hovel } = ObjectKind;

/** Slot 1 with a Barracks and `soldiers` Spearmen, facing 8 enemies of `foe`; its stores are full. */
function facing(foe: UnitKind, soldiers = 8): World {
  const world = aiWorld();
  openSlot(world, 1);
  build(world, ObjectKind.Barracks, 104, 104);
  for (let i = 0; i < soldiers; i++) world.spawnUnit(1, UnitKind.Spearman, 95 + i, 95);
  for (let i = 0; i < 8; i++) world.spawnUnit(0, foe, 40 + i, 40);
  fill(world);
  return world;
}

/** Fills slot 1's stores. */
function fill(world: World): void {
  const economy = world.economyOf(1) as Economy;
  for (const kind of RESOURCE_KINDS) economy.add(kind, economy.capacity(kind));
}

/** Slot 1's plan at `level`. */
function planOf(world: World, level: Level = 'hard', skipped: readonly ObjectKind[] = [], needsHousing = false): AnswerPlan | null {
  return new AnswerAdvisor().plan(
    readRealm(world, 1), world.researchOf(1)!, world.economyOf(1)!, AI_CONFIG.levels[level], new Set(skipped), needsHousing);
}

/** Places slot 1's `kind` at (tx, ty), its stores full before and after. */
function build(world: World, kind: ObjectKind, tx: number, ty: number): void {
  fill(world);
  const placed = world.apply({ type: 'placeBuilding', kind, tx, ty }, 1);
  expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
  fill(world);
}

/** The mines and smiths a plan for Knights asks for, in order, and where they fit. */
const INDUSTRY = [[IronMine, 80, 80], [Blacksmith, 104, 90], [Armourer, 108, 90], [IronMine, 82, 82]] as const;

describe('AnswerAdvisor', () => {
  it('against knights asks for a mine, the smiths and a second mine, one at a time', () => {
    const world = facing(UnitKind.Knight);
    for (const [kind, tx, ty] of INDUSTRY) {
      expect(planOf(world)?.build).toBe(kind);
      build(world, kind, tx, ty);
    }
    expect(planOf(world)?.build).toBeNull();
  });

  it('then upgrades the keep and researches crossbows at Hard, light cavalry at Medium', () => {
    const wanted = { hard: [Technology.BodkinArrows, Technology.Crossbows], medium: [Technology.TemperedSpears, Technology.LightHorse] };
    for (const level of ['hard', 'medium'] as const) {
      const world = facing(UnitKind.Knight);
      for (const [kind, tx, ty] of INDUSTRY) build(world, kind, tx, ty);
      const upgrade = planOf(world, level)!.command!;
      expect(upgrade.type).toBe('upgradeKeep');
      expect(world.apply(upgrade, 1).ok).toBe(true);
      for (const technology of wanted[level]) {
        fill(world);
        const command = planOf(world, level)!.command!;
        expect(command).toEqual({ type: 'research', technology });
        expect(world.apply(command, 1).ok).toBe(true);
        expect(planOf(world, level)?.command).toBeNull(); // busy
        for (let i = 0; i < TECHNOLOGIES[technology].ticks; i++) world.tick();
      }
      expect(planOf(world, level)).toBeNull(); // it can raise its answer now
    }
  });

  it('needs nothing new against light cavalry: spearmen are the answer', () => {
    expect(planOf(facing(UnitKind.LightCavalry))).toBeNull();
  });

  it('plans nothing at Easy, with too few soldiers, or where a building it needs has no site', () => {
    expect(planOf(facing(UnitKind.Knight), 'easy')).toBeNull();
    expect(planOf(facing(UnitKind.Knight, 3))).toBeNull();
    expect(planOf(facing(UnitKind.Knight), 'hard', [IronMine])).toBeNull();
  });

  it('houses workers first', () => {
    expect(planOf(facing(UnitKind.Knight), 'hard', [], true)?.build).toBe(Hovel);
  });

  it('saves up only for what is being gathered', () => {
    const world = facing(UnitKind.Knight);
    const economy = world.economyOf(1) as Economy;
    const empty = (): boolean => economy.spend(resources(economy.amount(ResourceKind.Wood), 0, 0));
    empty();
    expect(planOf(world)?.savings[ResourceKind.Wood]).toBe(0);
    build(world, ObjectKind.WoodcutterHut, 104, 98);
    empty();
    expect(planOf(world)?.savings[ResourceKind.Wood]).toBe(30);
  });
});
