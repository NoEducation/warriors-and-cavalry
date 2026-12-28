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

/** A key for tile (tx, ty) in a set; maps are far smaller than 65536 tiles a side. */
const key = (tx: number, ty: number): number => ty * 65536 + tx;

/** A planned outer ward: its box is the outer wall's perimeter, its steps are in the order they are built. */
export class OuterWard implements CastleGround {
  /** The Towers in the order archers are wanted on them. */
  public readonly towers: readonly WardPiece[];
  private readonly held = new Set<number>();
  private readonly gates = new Set<number>();

  /** A ward with the perimeter `box`, built by `steps`; `ways` are the ways out of its Gates, which no building may take. */
  public constructor(
    public readonly box: TileBox,
    public readonly steps: readonly WardStep[],
    private readonly ways: readonly TileBox[],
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

  /** True inside the outer wall, on the ward's Towers and in the ways out of its Gates. */
  public keepsClear(tx: number, ty: number): boolean {
    return inBox(this.box, tx, ty) || this.holds(tx, ty) || this.leads(tx, ty);
  }

  /** True when tile (tx, ty) is on a way out of a Gate. */
  public leads(tx: number, ty: number): boolean {
    return this.ways.some((way) => inBox(way, tx, ty));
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
