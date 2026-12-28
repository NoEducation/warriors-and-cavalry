// The ground a planned castle takes: what no building may cover, where its walls stand and where people pass them.
import type { TileCoord } from '../sim/tile-coord';
import { AI_CONFIG } from './ai-config';
import { outwardStep } from './enemy-side';
import { inBox } from './gate-corridor';
import type { OuterWard } from './outer-ward';
import { TownPlan } from './town-plan';
import type { WallRing } from './wall-ring';

/** What site finding and the home's routes ask of a planned castle or a part of it. */
export interface CastleGround {
  /**
   * True when no building may cover tile (tx, ty), but for the planned one on its plot. With `tied` the question is for a
   * building tied to a spot (a mine to its ground, a hut to the tree it clears), which may stand inside the walls wherever
   * nothing else is planned.
   */
  keepsClear(tx: number, ty: number, tied?: boolean): boolean;
  /** True when a Wall, Gate or Tower of the plan stands on tile (tx, ty). */
  holds(tx: number, ty: number): boolean;
  /** True when the plan has a Gate on tile (tx, ty), which the castle's own people walk through. */
  passes(tx: number, ty: number): boolean;
}

/** The whole planned castle: the inner ring, the outer ward round it, when there is one, and the town inside them. */
export class CastlePlan implements CastleGround {
  /** The castle of `ring` and `ward` (null: the ring alone), with the plots of `town` inside. */
  public constructor(
    public readonly ring: WallRing,
    public readonly ward: OuterWard | null,
    public readonly town: TownPlan = new TownPlan([]),
  ) {}

  /** True inside the walls, on them and in the ways out of the Gates; a `tied` building keeps off the walls, those ways and the town. */
  public keepsClear(tx: number, ty: number, tied = false): boolean {
    if (tied) return this.holds(tx, ty) || inBox(this.ring.corridor, tx, ty) || (this.ward?.leads(tx, ty) ?? false) || this.town.takes(tx, ty);
    return this.ring.keepsClear(tx, ty) || (this.ward?.keepsClear(tx, ty) ?? false);
  }

  /** The tile just past the way out of the front Gate, outside all walls. */
  public get outside(): TileCoord {
    const [dx, dy] = outwardStep(this.ring.side);
    const box = this.ward?.box ?? this.ring;
    const { tx, ty } = this.ring.gate;
    const depth = AI_CONFIG.gateCorridorDepth;
    const x = dx < 0 ? box.x0 : dx > 0 ? box.x1 : tx;
    const y = dy < 0 ? box.y0 : dy > 0 ? box.y1 : ty;
    return { tx: x + dx * depth, ty: y + dy * depth };
  }

  /** True when either part has a piece on tile (tx, ty). */
  public holds(tx: number, ty: number): boolean {
    return this.ring.holds(tx, ty) || (this.ward?.holds(tx, ty) ?? false);
  }

  /** True when either part has a Gate on tile (tx, ty). */
  public passes(tx: number, ty: number): boolean {
    return this.ring.passes(tx, ty) || (this.ward?.passes(tx, ty) ?? false);
  }
}
