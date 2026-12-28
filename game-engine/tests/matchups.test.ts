import { describe, expect, it } from 'vitest';
import { beats, matchupDamage, matchupPercent, strongAgainst, weakAgainst } from '../src/sim/matchups';
import { isSiege, UNIT_KIND_LIST, UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { combatWorld, run } from './combat-world';
import { warWorld } from './match-world';

const { Spearman, Archer, Crossbowman, Knight, LightCavalry, MountedKnight, Berserker, Catapult, BatteringRam } = UnitKind;

/** `count` soldiers of `kind` for `owner` in ranks of 8 whose first stands on column `tx`. */
function line(world: World, owner: number, kind: UnitKind, count: number, tx: number): readonly { readonly id: number; readonly hitPoints: number }[] {
  return Array.from({ length: count }, (_, i) => world.spawnUnit(owner, kind, tx + Math.floor(i / 8), 50 + (i % 8)));
}

/** Who is left standing on each side after `a` and `b` have fought in the open, each side ordered at the other. */
function battle(a: UnitKind, countA: number, b: UnitKind, countB: number): readonly [number, number] {
  const world = warWorld();
  const sides = [line(world, 0, a, countA, 60), line(world, 1, b, countB, 74)];
  const living = (side: number) => sides[side]!.filter((unit) => unit.hitPoints > 0);
  for (let tick = 0; tick < 3000 && living(0).length > 0 && living(1).length > 0; tick++) {
    if (tick % 20 === 0) {
      for (const slot of [0, 1]) {
        const unitIds = living(slot).map((u) => u.id).filter((id) => world.unitById(id)!.order === 'idle' && !world.unitById(id)!.target);
        if (unitIds.length > 0) world.apply({ type: 'orderAttack', unitIds, targetUnitId: living(1 - slot)[0]!.id }, slot);
      }
    }
    world.tick();
  }
  return [living(0).length, living(1).length];
}

describe('matchups', () => {
  it('gives every soldier a kind it beats and a kind that beats it', () => {
    for (const kind of UNIT_KIND_LIST.filter((each) => !isSiege(each))) {
      expect(strongAgainst(kind).length, `strong ${kind}`).toBeGreaterThan(0);
      expect(weakAgainst(kind).length, `weak ${kind}`).toBeGreaterThan(0);
      expect(beats(kind, kind)).toBe(false);
    }
  });

  it('follows the owner\'s rules: bolts for heavy armour, arrows for light, horses for foot, spears for horses', () => {
    expect([Knight, MountedKnight].map((k) => matchupPercent(Crossbowman, k))).toEqual([200, 200]);
    expect([Spearman, Archer, LightCavalry].map((k) => matchupPercent(Crossbowman, k))).toEqual([50, 50, 50]);
    expect([Spearman, Crossbowman].map((k) => matchupPercent(Archer, k))).toEqual([200, 200]);
    expect([Knight, MountedKnight].map((k) => matchupPercent(Archer, k))).toEqual([50, 50]);
    for (const rider of [LightCavalry, MountedKnight]) {
      expect([Archer, Crossbowman, Knight].map((k) => matchupPercent(rider, k))).toEqual([200, 200, 200]);
      expect(matchupPercent(rider, Spearman)).toBe(50);
      expect(matchupPercent(Spearman, rider)).toBe(200);
    }
  });

  it('makes a knight on foot deadly to spearmen and berserkers, and strong against archers', () => {
    expect([Spearman, Berserker].map((k) => matchupPercent(Knight, k))).toEqual([300, 300]);
    expect(matchupPercent(Knight, Archer)).toBe(200);
  });

  it('lets a fresh knight fell a fresh spearman or archer with one blow', () => {
    for (const kind of [Spearman, Archer]) {
      const world = combatWorld();
      world.spawnUnit(0, Knight, 5, 5);
      const foe = world.spawnUnit(1, kind, 6, 5);
      run(world, 1);
      expect(foe.hitPoints).toBeLessThanOrEqual(0);
    }
  });

  it('leaves siege engines out', () => {
    for (const engine of [Catapult, BatteringRam]) {
      expect(strongAgainst(engine)).toEqual([]);
      expect(weakAgainst(engine)).toEqual([]);
      expect(matchupPercent(Knight, engine)).toBe(100);
    }
  });

  it('takes whole hit points, and always at least one', () => {
    expect(matchupDamage(Archer, Knight, 7)).toBe(3);
    expect(matchupDamage(Archer, Knight, 1)).toBe(1);
    expect(matchupDamage(Archer, Spearman, 7)).toBe(14);
  });

  it('lands in a real fight', () => {
    const world = combatWorld();
    world.spawnUnit(0, Spearman, 5, 5);
    const horse = world.spawnUnit(1, LightCavalry, 6, 5);
    run(world, 1);
    expect(horse.hitPoints).toBe(95 - 20);
  });

  // Equal numbers in the open: the kind with the upper hand wins.
  const pairs: readonly (readonly [string, UnitKind, UnitKind])[] = [
    ['spearmen beat light cavalry', Spearman, LightCavalry],
    ['archers beat spearmen', Archer, Spearman],
    ['archers beat crossbowmen', Archer, Crossbowman],
    ['crossbowmen beat knights', Crossbowman, Knight],
    ['knights beat spearmen', Knight, Spearman],
    ['knights beat archers', Knight, Archer],
    ['light cavalry beats archers', LightCavalry, Archer],
    ['light cavalry beats crossbowmen', LightCavalry, Crossbowman],
    ['light cavalry beats knights', LightCavalry, Knight],
    ['mounted knights beat archers', MountedKnight, Archer],
    ['mounted knights beat knights', MountedKnight, Knight],
  ];
  it.each(pairs)('%s, 8 against 8', (_, winner, loser) => {
    expect(beats(winner, loser)).toBe(true);
    const [won, lost] = battle(winner, 8, loser, 8);
    expect(lost).toBe(0);
    expect(won).toBeGreaterThan(0);
  });

  it('lets knights beat five times as many spearmen or archers', () => {
    for (const foe of [Spearman, Archer]) {
      const [knights, foes] = battle(Knight, 8, foe, 40);
      expect(foes).toBe(0);
      expect(knights).toBeGreaterThan(0);
    }
  });

  it('lets spearmen stop mounted knights for less than the knights cost', () => {
    const [spearmen, knights] = battle(Spearman, 16, MountedKnight, 8);
    expect(knights).toBe(0);
    expect(spearmen).toBeGreaterThan(0);
  });
});
