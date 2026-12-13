// Whether an arrow flies clear from one tile to another: the tiles between them, traced with whole-number steps, must
// not block it. Pure, so the same shot is clear or blocked in every world.
import { ObjectKind } from './object-kind';

/** Whether tile (tx, ty) stops an arrow flying past at ground height. */
export type BlocksShot = (tx: number, ty: number) => boolean;

/**
 * True when an object of `kind` stops arrows at ground height: every building, wall, gate and tower; never trees,
 * stumps or stairs (low and open).
 */
export function kindBlocksShot(kind: ObjectKind): boolean {
  return kind !== ObjectKind.Tree && kind !== ObjectKind.Stump && kind !== ObjectKind.Stairs;
}

/**
 * True when no tile strictly between (x0, y0) and (x1, y1) blocks the shot, along a Bresenham line traced from the
 * lower endpoint (so the answer is the same both ways). A diagonal step whose two side tiles both block is blocked
 * too, so arrows never slip between wall pieces that touch at a corner. The end tiles never count.
 */
export function clearShot(x0: number, y0: number, x1: number, y1: number, blocks: BlocksShot): boolean {
  if (y0 > y1 || (y0 === y1 && x0 > x1)) return clearShot(x1, y1, x0, y0, blocks);
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x1 > x0 ? 1 : -1;
  const sy = y1 > y0 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  while (x !== x1 || y !== y1) {
    const e2 = 2 * err;
    const stepX = e2 > -dy;
    const stepY = e2 < dx;
    if (stepX && stepY && blocks(x + sx, y) && blocks(x, y + sy)) return false;
    if (stepX) {
      err -= dy;
      x += sx;
    }
    if (stepY) {
      err += dx;
      y += sy;
    }
    if ((x !== x1 || y !== y1) && blocks(x, y)) return false;
  }
  return true;
}
