// What the ground of one slot's home carries of a planned castle, read once per tile.
import type { Facing } from '../sim/facing';
import { ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import { WalkClass } from '../sim/walk-rules';
import type { World } from '../sim/world';
import { ownPiece, ownTowerAt, placeableInPeace } from './castle-pieces';
import { outwardStep } from './enemy-side';
import { gateCorridor } from './gate-corridor';
import { wallAfterClearing } from './wall-trees';

/**
 * What a tile is to a wall line: `free` for a wall (or an own castle piece stands there), a `tree` or stump to be cleared first,
 * a `barrier` that lets nobody pass anyway (water, a cliff), or `bad`: open ground that carries no wall, or a building.
 */
export type WallTile = 'free' | 'tree' | 'barrier' | 'bad';

/** Reads the ground for slot `slot`; keep it for one plan only, since it remembers what it saw. */
export class WallGround {
  private readonly seen = new Map<string, WallTile>();

  /** The ground of `world` as slot `slot` may build on it. */
  public constructor(private readonly world: World, private readonly slot: number) {}

  /** What `tile` is to a wall line. */
  public at(tile: TileCoord): WallTile {
    const id = `${tile.tx},${tile.ty}`;
    const known = this.seen.get(id);
    if (known !== undefined) return known;
    const found = this.look(tile);
    this.seen.set(id, found);
    return found;
  }

  /** True when a Tower stands with its footprint corner at `corner` or may be placed there. */
  public towerStands({ tx, ty }: TileCoord): boolean {
    return ownTowerAt(this.world, this.slot, tx, ty) || placeableInPeace(this.world, ObjectKind.Tower, tx, ty, this.slot);
  }

  /** True when a Gate stands or may stand on `gate` in the wall of `side`, with walkable tiles before and behind it. */
  public gateStands(gate: TileCoord, side: Facing): boolean {
    const { tx, ty } = gate;
    const [dx, dy] = outwardStep(side);
    if (!ownPiece(this.world, this.slot, tx, ty) && !placeableInPeace(this.world, ObjectKind.Gate, tx, ty, this.slot)) return false;
    return this.world.isWalkable(tx + dx, ty + dy) && this.world.isWalkable(tx - dx, ty - dy);
  }

  /** `gateStands`, and every tile of the Gate's corridor outside `side` is free ground. */
  public gateFits(gate: TileCoord, side: Facing): boolean {
    if (!this.gateStands(gate, side)) return false;
    const { x0, y0, x1, y1 } = gateCorridor(gate, side);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.world.walkClass(x, y) !== WalkClass.Ground) return false;
    return true;
  }

  /** Reads `tile` from the world. */
  private look({ tx, ty }: TileCoord): WallTile {
    const { world, slot } = this;
    if (ownPiece(world, slot, tx, ty) || placeableInPeace(world, ObjectKind.LowWall, tx, ty, slot)) return 'free';
    if (wallAfterClearing(world, slot, tx, ty)) return 'tree';
    return world.objectAt(tx, ty) === undefined && world.walkClass(tx, ty) === WalkClass.Blocked ? 'barrier' : 'bad';
  }
}
