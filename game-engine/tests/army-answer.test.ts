import { describe, expect, it } from 'vitest';
import { answerScore, armyWeights, kindBehind } from '../src/ai/army-answer';
import { UnitKind } from '../src/sim/unit-kind';
import type { UnitView } from '../src/sim/unit-view';
import { warWorld } from './match-world';

const { Spearman, Archer, Knight, Crossbowman, LightCavalry, Catapult } = UnitKind;
const ALL = [Spearman, Archer, Knight, Crossbowman, LightCavalry];

/** `count` enemies of `kind`. */
function enemies(kind: UnitKind, count = 8): UnitView[] {
  const world = warWorld();
  return Array.from({ length: count }, (_, i) => world.spawnUnit(0, kind, 40 + i, 40));
}

/** The first `size` soldiers raised one after another against `foes`, counted by kind. */
function raised(foes: readonly UnitView[], size: number, mix: readonly [number, number] = [1, 1]): Map<UnitKind, number> {
  const counts = new Map<UnitKind, number>();
  const weights = armyWeights(ALL, foes, mix);
  for (let i = 0; i < size; i++) {
    const kind = kindBehind(weights, counts)!;
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  return counts;
}

/** The kind `counts` holds most of. */
const most = (counts: ReadonlyMap<UnitKind, number>): UnitKind => [...counts].sort((a, b) => b[1] - a[1])[0]![0];

describe('the answer to an army', () => {
  it('is above 0 for a kind with the upper hand and below for one that loses', () => {
    expect(answerScore(Crossbowman, enemies(Knight))).toBeGreaterThan(0);
    expect(answerScore(Spearman, enemies(Knight))).toBeLessThan(0);
    expect(answerScore(Spearman, enemies(LightCavalry))).toBeGreaterThan(0);
  });

  it('hardly minds a lone scout, and siege engines not at all', () => {
    expect(answerScore(Spearman, enemies(LightCavalry, 1))).toBeLessThan(answerScore(Spearman, enemies(LightCavalry)) / 4);
    expect(answerScore(Spearman, enemies(Catapult))).toBe(0);
  });

  it('raises mostly the kind that beats the enemy, and keeps some of the usual mix', () => {
    expect(most(raised(enemies(LightCavalry), 20))).toBe(Spearman);
    const knights = raised(enemies(Knight), 20);
    expect(knights.get(LightCavalry)! + knights.get(Crossbowman)!).toBeGreaterThan(10);
    const archers = raised(enemies(Archer), 20);
    expect(most(archers)).toBe(Knight);
    expect(archers.get(LightCavalry)).toBeGreaterThan(archers.get(Spearman)!);
    expect(most(raised(enemies(Spearman), 20))).toBe(Knight);
    expect(knights.get(Spearman)).toBeGreaterThan(0);
  });

  it('keeps the usual mix when there is no enemy', () => {
    expect([...raised([], 12, [2, 1])].sort()).toEqual([[Spearman, 8], [Archer, 4]]);
  });
});
