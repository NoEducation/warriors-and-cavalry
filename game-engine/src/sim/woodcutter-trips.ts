// A woodcutter finishes started trees nearby, then looks farther afield as the grove runs out.
import type { MapObject } from './map-object';
import { OBJECT_KINDS, ObjectKind } from './object-kind';
import { PATH_CONFIG } from './path-config';
import type { Peasant } from './peasant';
import type { StepWalker } from './step-walker';
import { type PathTarget, targetAtWalkEnd, targetTiles } from './path-targets';
import type { PopulationHost } from './population-host';
import type { TreeClaims } from './tree-claims';
import { findFreeTree } from './tree-search';

export class WoodcutterTrips {
  private readonly searches = new Map<number, ReturnType<typeof findFreeTree>>();

  /** Woodcutters of `world`, walked by `walker`, claiming trees in `claims` (shared with every other slot's woodcutters). */
  public constructor(
    private readonly world: PopulationHost,
    private readonly walker: StepWalker,
    private readonly claims: TreeClaims,
  ) {}

  /** True when `p` works at a building that needs trees (a woodcutter's hut). */
  public isWoodcutter(p: Peasant): boolean {
    return this.world.objectById(p.workplaceId)?.kind === ObjectKind.WoodcutterHut;
  }

  /** `p` has reached its workplace: starts working there, or (a woodcutter) heads for the nearest free tree in reach. */
  public arriveAtWork(p: Peasant): void {
    if (this.isWoodcutter(p)) this.lookForTree(p);
    else p.startWorking();
  }

  /**
   * One tick of a woodcutter's own part of its trip: walking to its tree, or waiting for a free or reachable one.
   * Other workers and states are left alone.
   */
  public tick(p: Peasant): void {
    if (p.waitTicks > 0 && (p.state === 'toTree' || p.state === 'working')) {
      if (p.countDownWait()) this.lookForTree(p);
    } else if (p.state === 'toTree') {
      if (p.treeId === null) this.searchFarther(p);
      else this.tickToTree(p);
    }
  }

  /** True while free trees exist but none can be reached. */
  public isCutOff(p: Peasant): boolean {
    return p.state === 'toTree' && p.waitTicks > 0;
  }

  /** Try nearby trees first. If none are accessible, begin a map-wide search on the next tick. */
  private lookForTree(p: Peasant): void {
    this.release(p);
    const nearby = this.candidates(p.workplaceId);
    const started = nearby.filter((tree) => this.world.treeChopsTaken(tree.id) > 0);
    if (this.headFor(p, started) || (started.length < nearby.length && this.headFor(p, nearby))) return;
    for (const object of this.world.objects()) {
      if (!this.isFreeTree(object)) continue;
      this.searches.set(p.id, findFreeTree(this.world, this.claims, p));
      p.headToTree(null);
      return;
    }
    p.waitAtWork();
  }

  /** Resume a distant search. Check the actual route before claiming, since buildings may have changed. */
  private searchFarther(p: Peasant): void {
    const result = this.searches.get(p.id)!.next();
    if (!result.done) return;
    this.searches.delete(p.id);
    const id = result.value;
    const { width, height } = this.world.map;
    if (id !== null && this.walker.walkTo(p, this.world.accessTiles(id), width * height)) {
      this.claims.claim(id, p.id);
      p.headToTree(id);
    } else p.waitForTree();
  }

  /**
   * One tick of walking to its tree: picks again when the tree is gone or the way is blocked, starts chopping on
   * arrival.
   */
  private tickToTree(p: Peasant): void {
    const tree = p.treeId === null ? undefined : this.world.objectById(p.treeId);
    if (tree?.kind !== ObjectKind.Tree || this.walker.isNextStepBlocked(p)) {
      this.lookForTree(p);
      if (p.treeId === null) return;
    }
    this.walker.tick(p);
    if (p.stepTicks > 0 || p.pathIndex < p.path.length) return;
    if (this.isNextTo(p, p.treeId)) p.startChopping();
    else this.lookForTree(p);
  }

  /** Frees the tree `p` has claimed, if any. Call before it is removed or picks up its wood. */
  public release(p: Peasant): void {
    this.searches.delete(p.id);
    if (p.treeId === null) return;
    this.claims.release(p.treeId);
    p.dropTree();
  }

  /** Claim the tree next to the end of the shortest local walk. */
  private headFor(p: Peasant, trees: readonly PathTarget[]): boolean {
    if (!trees.length || !this.walker.walkTo(p, targetTiles(trees), PATH_CONFIG.treeSearchMaxExpanded)) return false;
    const tree = targetAtWalkEnd(p, trees)!;
    this.claims.claim(tree.id, p.id);
    p.headToTree(tree.id);
    return true;
  }

  /** Nearby trees in row order for the fast local search. */
  private candidates(hutId: number): PathTarget[] {
    const hut = this.world.objectById(hutId)!;
    const info = OBJECT_KINDS[hut.kind];
    const r = PATH_CONFIG.localTreeRadius;
    const { map } = this.world;
    const found: PathTarget[] = [];
    for (let ty = Math.max(0, hut.ty - r); ty <= Math.min(map.height - 1, hut.ty + info.height - 1 + r); ty++) {
      for (let tx = Math.max(0, hut.tx - r); tx <= Math.min(map.width - 1, hut.tx + info.width - 1 + r); tx++) {
        const object = this.world.objectAt(tx, ty);
        if (object && this.isFreeTree(object)) found.push({ id: object.id, tiles: this.world.accessTiles(object.id) });
      }
    }
    return found;
  }

  private isFreeTree(object: MapObject): boolean {
    return object.kind === ObjectKind.Tree && !this.claims.isClaimed(object.id);
  }

  /** True when `p` stands on a tile sharing an edge with the tree `treeId`. */
  private isNextTo(p: Peasant, treeId: number | null): boolean {
    const tree = treeId === null ? undefined : this.world.objectById(treeId);
    return tree !== undefined && Math.abs(p.tx - tree.tx) + Math.abs(p.ty - tree.ty) === 1;
  }
}
