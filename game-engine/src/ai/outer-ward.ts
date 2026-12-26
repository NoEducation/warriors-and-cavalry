// The outer ward of the computer's castle: the walls, Gates, Towers and Stairs round its inner ring, in building order.
import { type Facing } from '../sim/facing';
import { Footprint } from '../sim/footprint';
import { ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { CastleGround } from './castle-ground';
import { inBox, type TileBox } from './gate-corridor';

/** One building of the ward. */
export interface WardPiece {
  readonly type: 'piece';
  readonly kind: typeof ObjectKind.Gate | typeof ObjectKind.Tower | typeof ObjectKind.Stairs;
  readonly tx: number;
  readonly ty: number;
  /** The way a Gate passes through its wall. */
  readonly facing?: Facing;
}

/** A straight stretch of wall between two buildings of the ward, its tiles in order. */
export interface WardRun {
  readonly type: 'run';
  readonly tiles: readonly TileCoord[];
}

/** One step of building the ward. */
export type WardStep = WardPiece | WardRun;

/** Tiles inside the outer wall kept free of buildings, so defenders and workers get round the castle. */
const LANE = 2;

/** A key for tile (tx, ty) in a set; maps are far smaller than 65536 tiles a side. */
const key = (tx: number, ty: number): number => ty * 65536 + tx;

/** A planned outer ward: its box is the outer wall's perimeter, its steps are in the order they are built. */
export class OuterWard implements CastleGround {
  /** The Towers in the order archers are wanted on them. */
  public readonly towers: readonly WardPiece[];
  private readonly held = new Set<number>();
  private readonly gates = new Set<number>();

  /** A ward with the perimeter `box`, built by `steps`; `clear` are boxes no building may take besides the lane inside the wall. */
  public constructor(
    public readonly box: TileBox,
    public readonly steps: readonly WardStep[],
    private readonly clear: readonly TileBox[],
  ) {
    const pieces = steps.filter((step) => step.type === 'piece');
    this.towers = pieces.filter((piece) => piece.kind === ObjectKind.Tower);
    for (const piece of pieces) {
      if (piece.kind === ObjectKind.Stairs) continue;
      for (const tile of Footprint.of(piece.kind, piece.tx, piece.ty).tiles()) this.held.add(key(tile.tx, tile.ty));
      if (piece.kind === ObjectKind.Gate) this.gates.add(key(piece.tx, piece.ty));
    }
    for (const run of this.runs) for (const tile of run.tiles) this.held.add(key(tile.tx, tile.ty));
  }

  /** The stretches of wall, in building order. */
  public get runs(): readonly WardRun[] {
    return this.steps.filter((step) => step.type === 'run');
  }

  /** Every tile walled by a run, in building order. */
  public tiles(): TileCoord[] {
    return this.runs.flatMap((run) => run.tiles);
  }

  /** True on the ward's walls, Gates and Towers, the lane inside the outer wall and the boxes kept clear. */
  public keepsClear(tx: number, ty: number): boolean {
    if (this.holds(tx, ty) || this.clear.some((box) => inBox(box, tx, ty))) return true;
    const { x0, y0, x1, y1 } = this.box;
    return inBox(this.box, tx, ty) && Math.min(tx - x0, x1 - tx, ty - y0, y1 - ty) <= LANE;
  }

  /** True when a Wall, Gate or Tower of the ward stands on tile (tx, ty). */
  public holds(tx: number, ty: number): boolean {
    return this.held.has(key(tx, ty));
  }

  /** True when tile (tx, ty) is one of the ward's Gates. */
  public passes(tx: number, ty: number): boolean {
    return this.gates.has(key(tx, ty));
  }
}
