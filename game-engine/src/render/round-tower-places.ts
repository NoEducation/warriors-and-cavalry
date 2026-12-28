// Where soldiers stand on top of a round tower: in a ring inside its battlements, each at a place of its own.
import { hash2 } from '../sim/rng';
import { ObjectKind } from '../sim/object-kind';
import { roomPerTile } from '../sim/tower-kind';
import type { World } from '../sim/world';
import { ROUND_TOWER_WALK } from './buildings/round-tower-shape';
import { unitSpreadOffset } from './unit-render-config';
import type { GroundPoint } from './walk-height';

/** How far from the middle of the tower its soldiers stand. */
const RING = 0.55;

/** The order of each soldier among those on the same tile of a round tower, worked out once a tick. */
const orders = new WeakMap<World, { tick: number; readonly byId: Map<number, number> }>();

/** Moves `point` to place `order` (0 is the first) of tile (dx, dy) of the round tower whose corner is (tx, ty); more soldiers than places crowd behind them. */
export function roundTowerPlace(tx: number, ty: number, dx: number, dy: number, order: number, point: GroundPoint): GroundPoint {
  const room = roomPerTile(ObjectKind.RoundTower);
  const out = order < room ? RING : RING * (0.2 + 0.5 * hash2(order, dx, dy));
  // Each tile holds a quarter of the ring, shared evenly by its places.
  const turn = ((order % room) + 0.5) / room;
  const [side, along] = [Math.cos((turn * Math.PI) / 2), Math.sin((turn * Math.PI) / 2)];
  point.x = tx + 1 + (dx === 0 ? -1 : 1) * out * side;
  point.z = ty + 1 + (dy === 0 ? -1 : 1) * out * along;
  return point;
}

/**
 * Moves `point` to where unit `id` is placed on tile (tx, ty) of `world` when that is on a round tower, less the
 * `unitSpreadOffset` every figure is drawn off its place by; other tiles leave it as it is. Returns `point`.
 */
export function onRoundTower(world: World, id: number, tx: number, ty: number, point: GroundPoint): GroundPoint {
  const tower = world.objectAt(tx, ty);
  if (tower?.kind !== ObjectKind.RoundTower) return point;
  roundTowerPlace(tower.tx, tower.ty, tx - tower.tx, ty - tower.ty, orderOf(world, id), point);
  point.x -= unitSpreadOffset(id, 0);
  point.z -= unitSpreadOffset(id, 1);
  return point;
}

/** Pulls `point` inside the battlements of the round tower whose corner is (tx, ty). Returns `point`. */
export function insideRoundTower(tx: number, ty: number, point: GroundPoint): GroundPoint {
  const [x, z] = [point.x - tx - 1, point.z - ty - 1];
  const share = Math.min(1, ROUND_TOWER_WALK / Math.max(Math.sqrt(x * x + z * z), 1e-6));
  point.x = tx + 1 + x * share;
  point.z = ty + 1 + z * share;
  return point;
}

function orderOf(world: World, id: number): number {
  let known = orders.get(world);
  if (known?.tick !== world.tickCount) {
    known = { tick: world.tickCount, byId: new Map() };
    const onTile = new Map<number, number>();
    for (const unit of world.units()) {
      // One on its way up already has its place, so that it walks straight to it.
      const [x, y] = [unit.nextTx, unit.nextTy];
      if (unit.hitPoints <= 0 || world.objectAt(x, y)?.kind !== ObjectKind.RoundTower) continue;
      const key = y * world.map.width + x;
      known.byId.set(unit.id, onTile.get(key) ?? 0);
      onTile.set(key, (onTile.get(key) ?? 0) + 1);
    }
    orders.set(world, known);
  }
  return known.byId.get(id) ?? 0;
}
