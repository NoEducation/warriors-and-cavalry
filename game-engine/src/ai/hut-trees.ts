// Counts trees near candidate hut sites from one tally per think.
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import { TreeTally } from './tree-tally';

/** Answers how many trees a tree-felling building has nearby at a tile; keeps one think's tally. */
export class HutTrees {
  /** This think's tree count over the search square; made on first use. */
  private tally: TreeTally | null = null;

  /** Forgets the tally (trees fall and grow between thinks); call at the start of every think. */
  public newThink(): void {
    this.tally = null;
  }

  /** Check before accepting a site with no local grove. Workers can walk to distant trees. */
  public anywhere(world: World): boolean {
    for (const object of world.objects()) if (object.kind === ObjectKind.Tree) return true;
    return false;
  }

  /**
   * The trees near a `kind` building at `tile` when `kind` fells trees (a Woodcutter hut), else null. The
   * tally covers the search out to ring `maxRing` around `centre`; call only with tiles of that search.
   */
  public count(world: World, kind: ObjectKind, tile: TileCoord, centre: TileCoord, maxRing: number): number | null {
    const info = OBJECT_KINDS[kind];
    if (kind !== ObjectKind.WoodcutterHut) return null;
    const radius = AI_CONFIG.hutGroveRadius;
    const extent = maxRing + Math.max(info.width, info.height) + radius;
    this.tally ??= new TreeTally(world, {
      x0: centre.tx - extent,
      y0: centre.ty - extent,
      x1: centre.tx + extent,
      y1: centre.ty + extent,
    });
    return this.tally.count(TreeTally.reach(tile.tx, tile.ty, info.width, info.height, radius));
  }
}
