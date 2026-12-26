// The ground a planned castle takes: what no building may cover, where its walls stand and where people pass them.
import type { OuterWard } from './outer-ward';
import type { WallRing } from './wall-ring';

/** What site finding and the home's routes ask of a planned castle or a part of it. */
export interface CastleGround {
  /** True when no building may cover tile (tx, ty). */
  keepsClear(tx: number, ty: number): boolean;
  /** True when a Wall, Gate or Tower of the plan stands on tile (tx, ty). */
  holds(tx: number, ty: number): boolean;
  /** True when the plan has a Gate on tile (tx, ty), which the castle's own people walk through. */
  passes(tx: number, ty: number): boolean;
}

/** The whole planned castle: the inner ring and the outer ward round it, when there is one. */
export class CastlePlan implements CastleGround {
  /** The castle of `ring` and `ward` (null: the ring alone). */
  public constructor(public readonly ring: WallRing, public readonly ward: OuterWard | null) {}

  /** True when either part keeps tile (tx, ty) clear. */
  public keepsClear(tx: number, ty: number): boolean {
    return this.ring.keepsClear(tx, ty) || (this.ward?.keepsClear(tx, ty) ?? false);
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
