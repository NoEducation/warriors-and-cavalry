// What research does for the siege engines: bigger crews, and hides that keep arrows and bolts off the ram.
import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import type { Economy } from '../src/sim/economy';
import { ObjectKind } from '../src/sim/object-kind';
import { RESOURCE_KINDS } from '../src/sim/resource-kind';
import { TECHNOLOGIES, Technology } from '../src/sim/technology';
import { UnitKind } from '../src/sim/unit-kind';
import { unitStats } from '../src/sim/unit-levels';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { effectLines } from '../src/ui/technology-text';
import { combatWorld, run, runUntil } from './combat-world';
import { warWorld } from './match-world';

const { Catapult, BatteringRam } = UnitKind;

function fill(world: World): void {
  const economy = world.economy as Economy;
  for (const kind of RESOURCE_KINDS) economy.add(kind, economy.capacity(kind));
}

function research(world: World, ...list: Technology[]): void {
  for (const technology of list) {
    fill(world);
    expect(world.apply({ type: 'research', technology })).toEqual({ ok: true, technology });
    run(world, TECHNOLOGIES[technology].ticks);
  }
}

/** Ticks an engine of `kind` at `level` takes for 20 tiles. */
function walkTicks(kind: UnitKind, level: number): number {
  const world = combatWorld();
  const engine = world.spawnUnit(0, kind, 2, 5) as { id: number; tx: number; level: number };
  engine.level = level;
  world.apply({ type: 'orderMove', unitIds: [engine.id], tx: 22, ty: 5 });
  return runUntil(world, () => engine.tx === 22);
}

/** Hit points a ram at `level` has left after `shots` strikes of one enemy `shooter`. */
function ramAfter(level: number, shooter: UnitKind, shots: number): number {
  const world = warWorld();
  const ram = world.spawnUnit(0, BatteringRam, 50, 50) as { level: number; hitPoints: number };
  ram.level = level;
  const enemy = world.spawnUnit(1, shooter, 54, 50);
  let last = -1;
  for (let struck = 0; struck < shots; ) {
    world.tick();
    if (enemy.lastStrikeTick !== last) struck++;
    last = enemy.lastStrikeTick;
  }
  return ram.hitPoints;
}

describe('a full crew', () => {
  it.each([[Technology.CatapultCrew, Catapult, 28], [Technology.RamCrew, BatteringRam, 14]] as const)(
    'technology %i puts four people to the engine, standing or yet to come, and quickens it', (technology, kind, strikeTicks) => {
      const world = combatWorld(48);
      const keep = world.spawn(ObjectKind.Keep, 4, 4);
      const engine = world.spawnUnit(0, kind, 30, 30);
      expect(unitStats(kind, engine.level).crew).toBe(2);
      fill(world);
      world.apply({ type: 'upgradeKeep', objectId: keep.id });
      research(world, technology);
      for (const each of [engine, world.spawnUnit(0, kind, 32, 30)]) {
        expect(unitStats(kind, each.level)).toMatchObject({ crew: 4, strikeTicks });
      }
    });

  it.each([Catapult, BatteringRam])('walks engine %i a third faster', (kind) => {
    expect(walkTicks(kind, 0)).toBeGreaterThanOrEqual(80);
    expect(walkTicks(kind, 1)).toBeLessThanOrEqual(62);
  });
});

describe('wet hides', () => {
  it.each([UnitKind.Archer, UnitKind.Crossbowman])('let only every third shot of shooter %i hurt the ram', (shooter) => {
    expect(ramAfter(1, shooter, 6)).toBe(34);
    expect(ramAfter(2, shooter, 2)).toBe(40);
    expect(ramAfter(2, shooter, 6)).toBe(38);
  });

  it('do nothing against infantry', () => {
    expect(ramAfterMelee(2)).toBe(ramAfterMelee(0));
  });

  it('put the shots taken so far in the checksum', () => {
    const world = warWorld();
    const ram = world.spawnUnit(0, BatteringRam, 50, 50) as { shotsTaken: number };
    const before = worldChecksum(world);
    ram.shotsTaken = 1;
    expect(worldChecksum(world)).not.toBe(before);
  });
});

function ramAfterMelee(level: number): number {
  const world = warWorld();
  const ram = world.spawnUnit(0, BatteringRam, 50, 50) as { level: number; hitPoints: number };
  ram.level = level;
  world.spawnUnit(1, UnitKind.Spearman, 51, 50);
  run(world, 5);
  return ram.hitPoints;
}

it('says in both languages what each technology changes', () => {
  const words = (technology: Technology, messages = EN): string[] => effectLines(technology).map((line) => line(messages));
  expect(words(Technology.CatapultCrew)).toEqual(['Attack interval: 4 s → 2.8 s', 'Crew: 2 → 4', 'Speed: 2.5 tiles/s → 3.3 tiles/s']);
  expect(words(Technology.RamCrew)).toEqual(['Attack interval: 2 s → 1.4 s', 'Crew: 2 → 4', 'Speed: 2.5 tiles/s → 3.3 tiles/s']);
  expect(words(Technology.WetHides)).toEqual(['Arrows or bolts to destroy it: 40 → 120']);
  expect(words(Technology.RamCrew, PL)[2]).toBe('Szybkość: 2,5 pola/s → 3,3 pola/s');
});
