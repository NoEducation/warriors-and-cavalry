// Plans the outer ward: how far out each side lies, then its walls, Gates, Towers, cross walls and Stairs in building order.
import type { Facing } from '../sim/facing';
import { ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import { AI_CONFIG } from './ai-config';
import { CastlePlan } from './castle-ground';
import { gateCorridor, type TileBox } from './gate-corridor';
import { keepsHomeOpen } from './home-access';
import { OuterWard, type WardPiece, type WardStep } from './outer-ward';
import type { RealmSnapshot } from './realm-snapshot';
import type { WallRing } from './wall-ring';
import { WallGround } from './wall-ground';
import { besideSides, cornerTowers, gateFacing, OPPOSITE, runsAlongX, sideSpan, sideTile, sideTower } from './ward-sides';
import type { World } from '../sim/world';

/** Tiles inside the outer wall where a cross wall has its Gate, in the lane kept free of buildings. */
const CROSS_GATE_DEPTH = 2;

/** Plans one outer ward round `ring`. Make one per plan: it remembers what it read of the ground. */
export class WardPlanner {
  private readonly ground: WallGround;

  /** A planner for the ward round `ring`, the planned ring of `snapshot`'s slot. */
  public constructor(private readonly world: World, private readonly snapshot: RealmSnapshot, private readonly ring: WallRing) {
    this.ground = new WallGround(world, snapshot.slot);
  }

  /**
   * The ward whose four sides, each one of `AI_CONFIG.wardGaps` outside the ring, stand on ground that carries a wall, holds a
   * few trees or lets nobody pass, whose front Gate has a free way out, and that keeps the home open; the gaps earliest in the
   * list win. Null when there is none. Reads the world only.
   */
  public plan(): OuterWard | null {
    let tries: number = AI_CONFIG.wardTries;
    for (const box of this.boxes()) {
      if (!this.fits(box)) continue;
      const ward = new OuterWard(box, this.steps(box), this.clearBoxes(box));
      if (keepsHomeOpen(this.world, this.snapshot, [], null, new CastlePlan(this.ring, ward))) return ward;
      if (--tries === 0) return null;
    }
    return null;
  }

  /** Every perimeter the gaps allow, those with the preferred gaps first. */
  private boxes(): TileBox[] {
    const { x0, y0, x1, y1 } = this.ring;
    const gaps = AI_CONFIG.wardGaps;
    const out: { box: TileBox; rank: number }[] = [];
    gaps.forEach((n, i) => gaps.forEach((e, j) => gaps.forEach((s, k) => gaps.forEach((w, l) => {
      out.push({ box: { x0: x0 - w, y0: y0 - n, x1: x1 + e, y1: y1 + s }, rank: i + j + k + l });
    }))));
    return out.sort((a, b) => a.rank - b.rank).map(({ box }) => box);
  }

  /** True when all four sides of `box` may be walled and the front Gate may stand with its way out free. */
  private fits(box: TileBox): boolean {
    let trees = 0;
    for (const side of ['north', 'east', 'south', 'west'] as const) {
      for (const tile of this.line(box, side)) {
        const ground = this.ground.at(tile);
        if (ground === 'bad' || (ground === 'tree' && ++trees > AI_CONFIG.wallTreeTiles)) return false;
      }
    }
    return this.ground.gateFits(this.gate(box, this.ring.side), this.ring.side);
  }

  /** The ward's buildings on `box`, in building order; Towers, the back and side Gates and cross walls whose ground is bad are left out. */
  private steps(box: TileBox): WardStep[] {
    const front = this.ring.side;
    const back = OPPOSITE[front];
    const beside = besideSides(front);
    const along = this.gateAlong();
    const middle = this.middle();
    const frontGate = this.gatePiece(this.gate(box, front), front);
    const backGates = [back, ...beside]
      .filter((side) => this.ground.gateFits(this.gate(box, side), side))
      .map((side) => this.gatePiece(this.gate(box, side), side));
    const gateTowers = this.towers([sideTower(box, front, along - 3), sideTower(box, front, along + 2)]);
    const frontCorners = this.towers(cornerTowers(box, front));
    const backCorners = this.towers(cornerTowers(box, back));
    const sideTowers = this.towers([sideTower(box, back, along + 2), ...beside.map((side) => sideTower(box, side, middle + 2))]);
    const pieces = [frontGate, ...backGates, ...gateTowers, ...frontCorners, ...backCorners, ...sideTowers];
    const taken = new OuterWard(box, pieces, []);
    const runs = (side: Facing): WardStep[] => this.runs(this.line(box, side), taken);
    return [
      frontGate, ...gateTowers, ...runs(front), ...frontCorners,
      ...backGates, ...beside.flatMap(runs), ...runs(back),
      ...beside.flatMap((side) => [front, back].flatMap((end) => this.crossWall(box, side, this.depth(end)))),
      ...backCorners, ...sideTowers,
      this.stairs(sideTile(box, front, along + 4, 1)), this.stairs(sideTile(box, back, along - 2, 1)),
    ];
  }

  /** The front court, and the ways out of all four outer Gates. */
  private clearBoxes(box: TileBox): TileBox[] {
    const { side } = this.ring;
    const court = { ...box, ...{ north: { y1: this.ring.y0 }, south: { y0: this.ring.y1 }, west: { x1: this.ring.x0 }, east: { x0: this.ring.x1 } }[side] };
    return [court, ...(['north', 'east', 'south', 'west'] as const).map((end) => gateCorridor(this.gate(box, end), end))];
  }

  /** The wall from the ring to `side` of `box` at coordinate `along`, with a Gate; nothing when its ground is bad. */
  private crossWall(box: TileBox, side: Facing, along: number): WardStep[] {
    const tiles: TileCoord[] = [];
    for (let depth = 1; ; depth++) {
      const tile = sideTile(box, side, along, depth);
      if (this.ring.holds(tile.tx, tile.ty)) break;
      tiles.push(tile);
    }
    const gate = sideTile(box, side, along, CROSS_GATE_DEPTH);
    // The wall runs away from `side`, so its Gate passes along that side.
    const across = besideSides(side)[0];
    if (tiles.some((t) => this.ground.at(t) === 'bad') || !this.ground.gateStands(gate, across)) return [];
    const piece = this.gatePiece(gate, across);
    return [piece, ...this.runs(tiles, new OuterWard(box, [piece], []))];
  }

  /** The stretches of `tiles` that `taken` has no building on and that are not closed by the ground itself. */
  private runs(tiles: readonly TileCoord[], taken: OuterWard): WardStep[] {
    const out: TileCoord[][] = [[]];
    for (const tile of tiles) {
      if (taken.holds(tile.tx, tile.ty) || this.ground.at(tile) === 'barrier') out.push([]);
      else out.at(-1)!.push(tile);
    }
    return out.filter((run) => run.length > 0).map((run) => ({ type: 'run', tiles: run }));
  }

  /** Every tile of `side` of `box`, both corners included. */
  private line(box: TileBox, side: Facing): TileCoord[] {
    const [first, last] = sideSpan(box, side);
    return Array.from({ length: last - first + 1 }, (_, i) => sideTile(box, side, first + i));
  }

  /** The ring's Gate's place along the front, which the ward's front and back Gates share. */
  private gateAlong(): number {
    return runsAlongX(this.ring.side) ? this.ring.gate.tx : this.ring.gate.ty;
  }

  /** The middle of the ring between its front and its back. */
  private middle(): number {
    const front = this.ring.side;
    return Math.floor((this.depth(front) + this.depth(OPPOSITE[front])) / 2);
  }

  /** The Gate tile on `side` of `box`: in line with the ring's Gate at the front and the back, in the middle of the ring beside. */
  private gate(box: TileBox, side: Facing): TileCoord {
    return sideTile(box, side, runsAlongX(side) === runsAlongX(this.ring.side) ? this.gateAlong() : this.middle());
  }

  /** The row (north, south) or column (east, west) of the ring's wall on `side`. */
  private depth(side: Facing): number {
    const { tx, ty } = sideTile(this.ring, side, 0);
    return runsAlongX(side) ? ty : tx;
  }

  /** Towers with their footprint corners at `corners`, but for those whose ground does not carry one. */
  private towers(corners: readonly TileCoord[]): WardPiece[] {
    return corners.filter((corner) => this.ground.towerStands(corner)).map((corner) => ({ type: 'piece', kind: ObjectKind.Tower, ...corner }));
  }

  /** A Gate on `tile` in the wall of `side`. */
  private gatePiece(tile: TileCoord, side: Facing): WardPiece {
    return { type: 'piece', kind: ObjectKind.Gate, ...tile, facing: gateFacing(side) };
  }

  /** Stairs on `tile`. */
  private stairs(tile: TileCoord): WardPiece {
    return { type: 'piece', kind: ObjectKind.Stairs, ...tile };
  }
}
