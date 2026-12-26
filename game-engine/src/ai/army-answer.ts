// Which soldiers answer the enemy's army: how well each kind fares against what the enemy has, and what to raise next.
import { matchupPercent } from '../sim/matchups';
import { isSiege, UnitKind } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import { AI_CONFIG, type LevelProfile } from './ai-config';

/**
 * How well `kind` fares against `enemies`: for each, what its strikes do to it less what the enemy's do in return, in
 * percent, on average. Fewer than `AI_CONFIG.answerFullAt` enemies count for less, so a scout changes little. Above 0
 * it has the upper hand. Siege engines are left out.
 */
export function answerScore(kind: UnitKind, enemies: readonly UnitView[]): number {
  const fighters = enemies.filter((enemy) => !isSiege(enemy.kind));
  let total = 0;
  for (const enemy of fighters) total += matchupPercent(kind, enemy.kind) - matchupPercent(enemy.kind, kind);
  return total / Math.max(AI_CONFIG.answerFullAt, fighters.length);
}

/**
 * The share of the army each of `kinds` should have, as weights: what the kind gains against `enemies` over the poorer
 * of Spearmen and Archers, on top of the level's own mix of those two. With no enemy it is that mix alone.
 */
export function armyWeights(
  kinds: readonly UnitKind[],
  enemies: readonly UnitView[],
  mix: LevelProfile['mix'],
): ReadonlyMap<UnitKind, number> {
  const floor = Math.min(0, answerScore(UnitKind.Spearman, enemies), answerScore(UnitKind.Archer, enemies));
  const perPart = AI_CONFIG.answerMixWeight / (mix[0] + mix[1]);
  const usual = new Map<UnitKind, number>([[UnitKind.Spearman, mix[0] * perPart], [UnitKind.Archer, mix[1] * perPart]]);
  return new Map(kinds.map((kind) => [kind, Math.max(0, answerScore(kind, enemies) - floor) + (usual.get(kind) ?? 0)]));
}

/** The kind of `weights` furthest behind its share of the army `counts`; the first on a tie, null when none has a share. */
export function kindBehind(weights: ReadonlyMap<UnitKind, number>, counts: ReadonlyMap<UnitKind, number>): UnitKind | null {
  let best: UnitKind | null = null;
  let least = Infinity;
  for (const [kind, weight] of weights) {
    if (weight <= 0) continue;
    const filled = (counts.get(kind) ?? 0) / weight;
    if (filled < least) [best, least] = [kind, filled];
  }
  return best;
}
