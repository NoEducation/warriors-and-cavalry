// Where wild animals may walk and where they choose to go: the animals' walk class, the shyness test and goal picking.
import type { Animal } from './animal';
import { ANIMAL_KINDS } from './animal-kind';
import { OBJECT_KINDS, ObjectKind } from './object-kind';
import { hash2 } from './rng';
import type { TileCoord } from './tile-coord';
import { TileType } from './tiles';
import { WalkClass } from './walk-rules';
import { WILDLIFE_CONFIG } from './wildlife-config';
import type { World } from './world';

/** The draw index of a goal try's dx; its dy is the next index. Rests use `REST_DRAW`. */
const DRAWS_PER_TRY = 2;

/** Draw index for the length of a rest, kept apart from the goal draws so the two are not correlated. */
export const REST_DRAW = 15;

/**
 * Bits of a tick's draw index; 2 * goalTries draws and `REST_DRAW` must fit below `1 << DRAW_BITS`. `tick << 4`
 * reaches the sign bit after 2^27 ticks (about 155 days of play) and wraps after that, but hash2 still gets a
 * well-defined int32, so draws stay deterministic.
 */
const DRAW_BITS = 4;

/** A goal tile, and 1 in `calm` when it is near a building (no clear tile was found), else 0. */
export interface GoalPick extends TileCoord {
  readonly calm: number;
}

export class AnimalGoals {
  private readonly seed: number;

  /** Goals and walk classes for animals in `world`. */
  public constructor(private readonly world: World) {
    this.seed = world.map.seed ^ WILDLIFE_CONFIG.seedSalt;
  }

  /**
   * What tile (tx, ty) is to an animal: Blocked on water, outside the map, or under any object other than a tree or
   * stump (so gates, stairs, walls and towers too); Ground otherwise. Animals never climb onto the wall walk.
   */
  public readonly walkClass = (tx: number, ty: number): WalkClass => {
    const tile = this.world.map.tileAt(tx, ty);
    if (tile === undefined || tile === TileType.Water) return WalkClass.Blocked;
    const kind = this.world.objectAt(tx, ty)?.kind;
    if (kind === undefined || kind === ObjectKind.Tree || kind === ObjectKind.Stump) return WalkClass.Ground;
    return WalkClass.Blocked;
  };

  /** Whether any object of a buildable kind covers a tile within `radius` tiles (Chebyshev distance) of (tx, ty). */
  public nearBuilding(tx: number, ty: number, radius: number): boolean {
    for (let y = ty - radius; y <= ty + radius; y++) {
      for (let x = tx - radius; x <= tx + radius; x++) {
        const object = this.world.objectAt(x, y);
        if (object !== undefined && OBJECT_KINDS[object.kind].buildable) return true;
      }
    }
    return false;
  }

  /**
   * A tile for `animal` to walk to at `tick`, or null when none of its tries is fit. A leader, or a follower that gave
   * up on its leader, roams around its own tile; a follower picks near `leader` (its goal while it walks). Its own tile
   * is never a goal, so an animal with nowhere to go fails and backs off. The first try clear of buildings wins
   * (`calm` 0); when every fit try is near one, the first fit try is taken anyway (`calm` 1).
   */
  public pick(animal: Animal, leader: Animal, tick: number): GoalPick | null {
    const roams = animal.isLeader || animal.failures >= WILDLIFE_CONFIG.followerGiveUp;
    const leaderWalks = !leader.walkDone;
    const cx = roams ? animal.tx : leaderWalks ? leader.goalTx : leader.tx;
    const cy = roams ? animal.ty : leaderWalks ? leader.goalTy : leader.ty;
    const radius = roams ? ANIMAL_KINDS[animal.kind].roamRadius : WILDLIFE_CONFIG.followRadius;
    const shyness = ANIMAL_KINDS[animal.kind].shyness;
    let fallback: GoalPick | null = null;
    for (let i = 0; i < WILDLIFE_CONFIG.goalTries; i++) {
      const tx = cx + this.offset(animal.id, tick, i * DRAWS_PER_TRY, radius);
      const ty = cy + this.offset(animal.id, tick, i * DRAWS_PER_TRY + 1, radius);
      if ((tx === animal.tx && ty === animal.ty) || !this.isOpenGround(tx, ty)) continue;
      if (!this.nearBuilding(tx, ty, shyness)) return { tx, ty, calm: 0 };
      fallback ??= { tx, ty, calm: 1 };
    }
    return fallback;
  }

  /** Draw `n` of animal `id` at `tick`: a float in [0, 1). Each animal has a few draws per tick. */
  public draw(id: number, tick: number, n: number): number {
    return hash2(this.seed, id, (tick << DRAW_BITS) | n);
  }

  /** An offset in -radius..radius from draw `n`. */
  private offset(id: number, tick: number, n: number, radius: number): number {
    return Math.floor(this.draw(id, tick, n) * (2 * radius + 1)) - radius;
  }

  /** Whether (tx, ty) is in bounds, Grass or Sand, and free of any object. */
  private isOpenGround(tx: number, ty: number): boolean {
    const tile = this.world.map.tileAt(tx, ty);
    if (tile !== TileType.Grass && tile !== TileType.Sand) return false;
    return this.world.objectAt(tx, ty) === undefined;
  }
}
