// Asks for Woodcutter huts to fell the trees left on the wall ring, one hut and one tree at a time.
import { ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import type { BuildRequest } from './builder';
import type { RealmSnapshot } from './realm-snapshot';
import { hutClears, hutDistance, openTrees } from './tree-gaps';
import type { WallRing } from './wall-ring';

/** Remembers the ring tree it last asked a hut for, so it waits for that hut instead of asking again. */
export class TreeClearing {
  /** The ring tree the last request named, or null. */
  private asked: TileCoord | null = null;
  /** The own Woodcutter huts standing when it was asked for: none of them is the hut asked for. */
  private older = new Set<number>();

  /**
   * A Woodcutter hut wanted by a tree on `ring` (`near`), when the ring's only open tiles are trees and stumps; null
   * while the tree last asked for still stands and a hut placed since stands within `AI_CONFIG.clearingHutReach` of
   * it, or while an own hut fells some ring tree next (`hutClears`), so at most one is asked at a time. Call once per
   * think.
   */
  public request(world: World, snapshot: RealmSnapshot, ring: WallRing): BuildRequest | null {
    const trees = openTrees(world, snapshot.slot, ring);
    const huts = snapshot.buildings.filter((b) => b.kind === ObjectKind.WoodcutterHut);
    const asked = this.asked;
    const standing = asked !== null && trees.some((t) => t.tx === asked.tx && t.ty === asked.ty);
    const placed = huts.filter((h) => !this.older.has(h.id));
    if (standing && placed.some((h) => hutDistance(h.tx, h.ty, asked) <= AI_CONFIG.clearingHutReach)) return null;
    if (trees.some((t) => huts.some((h) => hutClears(world, h.tx, h.ty, t)))) return null;
    if (!standing) this.older = new Set(huts.map((h) => h.id));
    this.asked = trees[0] ?? null;
    return this.asked === null ? null : { kind: ObjectKind.WoodcutterHut, reason: 'castle', near: this.asked };
  }
}
