// Player-facing text for an amount of resources, e.g. a building's cost. No DOM.
import type { Messages, TextPick } from '../i18n/messages';
import { RESOURCE_KINDS, type ResourceAmounts, type ResourceKind } from '../sim/resource-kind';
import type { WallLinePreview } from '../sim/wall-builder';

/** One resource of a cost and how much of it. */
export interface CostPart {
  readonly kind: ResourceKind;
  readonly amount: number;
}

/** `50 wood, 40 stone`: every non-zero amount in resource order, or `free` when all are zero. */
export function costText(m: Messages, cost: ResourceAmounts): string {
  const parts = costParts(cost).map((part) => `${part.amount} ${m.build.amounts[part.kind]}`);
  return parts.length > 0 ? parts.join(', ') : m.build.free;
}

/** Every non-zero amount of `cost` with its resource, in resource order; empty when free. For icon cost lines. */
export function costParts(cost: ResourceAmounts): readonly CostPart[] {
  return RESOURCE_KINDS.filter((kind) => cost[kind] > 0).map((kind) => ({ kind, amount: cost[kind] }));
}

/** `Wall: 12 pieces, 3 repairs, 27 stone`: what a wall drag would place and repair, and the cost; no cost for nothing. */
export function wallLineText({ kind, placedCount, repairedCount, cost }: Pick<WallLinePreview, 'kind' | 'placedCount' | 'repairedCount' | 'cost'>): TextPick {
  return (m) => {
    const parts = [m.build.wallLine(m.names.objects[kind], placedCount)];
    if (repairedCount > 0) parts.push(m.build.wallRepairs(repairedCount));
    if (placedCount + repairedCount > 0) parts.push(costText(m, cost));
    return parts.join(', ');
  };
}
