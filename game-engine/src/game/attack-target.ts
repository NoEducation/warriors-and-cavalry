// What a right click would attack, and which enemies the player's soldiers are going for: one answer for the order, the
// highlight under the cursor and the marks over the targets.
import type { MapObject } from '../sim/map-object';
import { isPlayerSlot } from '../sim/owner';
import type { Sight } from '../sim/sight';
import type { TileCoord } from '../sim/tile-coord';
import { isSiege } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { nearestEnemyUnit } from './unit-pick';

/** An enemy soldier or an enemy building. */
export type AttackTarget = { readonly unit: UnitView; readonly building?: undefined } | { readonly building: MapObject; readonly unit?: undefined };

/**
 * What the home slot's soldiers `unitIds` would attack for a right click on `tile`: the enemy `aimed` at (the figure
 * under the cursor) or standing on the tile, else an enemy building there, else an enemy next to it; null for a move.
 * Siege engines take the building before a defender in it. Only what `sight` shows counts.
 */
export function attackTargetAt(world: World, unitIds: readonly number[], tile: TileCoord, aimed: UnitView | null, sight: Sight): AttackTarget | null {
  const enemy = aimed ?? nearestEnemyUnit(world, tile, world.homeSlot, sight);
  const { tx, ty } = aimed ?? tile;
  const standing = world.objectAt(tx, ty);
  const building = standing && sight.knows(standing) && isPlayerSlot(standing.owner) && !world.allied(standing.owner, world.homeSlot) && world.buildingHitPoints(standing.id) ? standing : null;
  const direct = enemy !== null && enemy.tx === tx && enemy.ty === ty;
  if (building && (!direct || unitIds.some((id) => isEngine(world, id)))) return { building };
  return enemy ? { unit: enemy } : null;
}

/** True when any of `unitIds` can fight `target`: siege engines alone cannot fight soldiers. */
export function canAttack(world: World, unitIds: readonly number[], target: AttackTarget): boolean {
  return target.building !== undefined || unitIds.some((id) => !isEngine(world, id));
}

/**
 * Every enemy the home slot's soldiers are ordered to attack, and the enemy soldiers the `selected` ones fight on their
 * own, each once. Buildings `sight` does not know are left out; hidden soldiers are for the drawing to leave out.
 */
export function attackedBy(world: World, selected: readonly number[], sight: Sight): AttackTarget[] {
  const chosen = new Set(selected);
  const units = new Map<number, AttackTarget>();
  const buildings = new Map<number, AttackTarget>();
  for (const soldier of world.units()) {
    const { target } = soldier;
    if (soldier.owner !== world.homeSlot || !target || (soldier.order !== 'attack' && !chosen.has(soldier.id))) continue;
    if (target.type === 'unit' && !units.has(target.id)) {
      const unit = world.unitById(target.id);
      if (unit && unit.hitPoints > 0) units.set(target.id, { unit });
    } else if (target.type === 'building' && !buildings.has(target.id)) {
      const building = world.objectById(target.id);
      if (building && sight.knows(building)) buildings.set(target.id, { building });
    }
  }
  return [...units.values(), ...buildings.values()];
}

function isEngine(world: World, id: number): boolean {
  const unit = world.unitById(id);
  return unit !== undefined && isSiege(unit.kind);
}
