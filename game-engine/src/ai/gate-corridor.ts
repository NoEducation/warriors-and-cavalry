// The way out of the computer's castle: the tiles in front of its Gate that no building may take.
import type { Facing } from '../sim/facing';
import type { TileCoord } from '../sim/tile-coord';
import { AI_CONFIG } from './ai-config';
import { outwardStep } from './enemy-side';

/** An inclusive box of tiles. */
export interface TileBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/**
 * The corridor outside a Gate at `gate` on `side`: the tile in front of it and its two side neighbours, reaching
 * `AI_CONFIG.gateCorridorDepth` tiles outward (3 wide by that deep).
 */
export function gateCorridor(gate: TileCoord, side: Facing): TileBox {
  const [dx, dy] = outwardStep(side);
  const depth = AI_CONFIG.gateCorridorDepth;
  const [ax, bx] = [gate.tx + dx, gate.tx + dx * depth];
  const [ay, by] = [gate.ty + dy, gate.ty + dy * depth];
  const across = dx === 0 ? [1, 0] : [0, 1];
  return {
    x0: Math.min(ax, bx) - across[0]!,
    y0: Math.min(ay, by) - across[1]!,
    x1: Math.max(ax, bx) + across[0]!,
    y1: Math.max(ay, by) + across[1]!,
  };
}

/** True when tile (tx, ty) lies in `box`. */
export function inBox(box: TileBox, tx: number, ty: number): boolean {
  return tx >= box.x0 && tx <= box.x1 && ty >= box.y0 && ty <= box.y1;
}
