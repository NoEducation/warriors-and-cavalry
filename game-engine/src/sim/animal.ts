// One wild animal: its state and every change to its walk, each a named transition.
import type { AnimalKind } from './animal-kind';
import type { AnimalView } from './animal-view';
import type { TileCoord } from './tile-coord';
import type { Walker } from './walker';
import { WalkMode } from './walk-rules';

const NO_TILES: readonly TileCoord[] = Object.freeze([]);

/** The mutable animal record. `Wildlife` changes it; everyone else sees it as an `AnimalView`. */
export class Animal implements AnimalView, Walker {
  public tx: number;
  public ty: number;
  public nextTx: number;
  public nextTy: number;
  public stepProgress = 0;
  public stepTicks = 0;
  public path = NO_TILES;
  public pathIndex = 0;
  public walkMode: WalkMode = WalkMode.Ground;
  public restTicks = 0;
  public failures = 0;
  public calm = 0;
  public goalTx: number;
  public goalTy: number;

  /** A new animal of `kind` in group `groupId`, standing still on tile (tx, ty) with its goal there. */
  public constructor(
    public readonly id: number,
    public readonly kind: AnimalKind,
    public readonly groupId: number,
    tx: number,
    ty: number,
  ) {
    this.tx = this.nextTx = this.goalTx = tx;
    this.ty = this.nextTy = this.goalTy = ty;
  }

  /** True when it leads its group. */
  public get isLeader(): boolean {
    return this.groupId === this.id;
  }

  /** Replaces the current walk with `path` (empty to stop after the current step), walked in `mode`. */
  public startWalk(path: readonly TileCoord[], mode: WalkMode = WalkMode.Ground): void {
    this.path = path;
    this.pathIndex = 0;
    this.walkMode = mode;
  }

  /** Starts the step onto the next tile of its walk, taking `ticks` ticks. Call only between steps, with tiles left. */
  public stepToNextTile(ticks: number): void {
    const next = this.path[this.pathIndex++];
    this.nextTx = next.tx;
    this.nextTy = next.ty;
    this.stepProgress = 0;
    this.stepTicks = ticks;
  }

  /** Advances the current step by one tick; on its last tick it stands on the next tile and stops moving. */
  public advanceStep(): void {
    this.stepProgress++;
    if (this.stepProgress < this.stepTicks) return;
    this.tx = this.nextTx;
    this.ty = this.nextTy;
    this.stepProgress = 0;
    this.stepTicks = 0;
  }

  /** True when it stands at the end of its walk: no step under way and no tile left. */
  public get walkDone(): boolean {
    return this.stepTicks === 0 && this.pathIndex >= this.path.length;
  }
}
