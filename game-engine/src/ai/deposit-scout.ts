// Scouts the whole island for quarry ground and iron ore: which patches the computer may mine, the best first, and
// whether its workers can walk to them.
import { firstAccessTile } from '../sim/access-order';
import { type HomeArea, tileInArea } from '../sim/home-area';
import { ownerWalkClass } from '../sim/owner-walk-class';
import { PathFinder } from '../sim/path-finder';
import type { TileCoord } from '../sim/tile-coord';
import type { TileType } from '../sim/tiles';
import { WalkMode } from '../sim/walk-rules';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import { type Deposit, depositsOf } from './deposit';
import { enemiesOf } from './enemies-of';
import type { RealmSnapshot } from './realm-snapshot';
import { searchCentre } from './site-rings';

/** Whether a patch could be walked to, and when that was looked at. */
interface Route {
  readonly open: boolean;
  readonly tick: number;
}

/** Knows the mine ground of one world for one slot. */
export class DepositScout {
  /** The patches the slot may mine, per ground, in no particular order. */
  private readonly allowed = new Map<TileType, readonly Deposit[]>();
  /** The same as `best` offers them, for the search centre they were sorted for. */
  private readonly sorted = new Map<TileType, { readonly centre: TileCoord; readonly deposits: readonly Deposit[] }>();
  /** The home areas `allowed` and `sorted` were made for; a Keep's upgrade changes them. */
  private areas: readonly HomeArea[] = [];
  private readonly routes = new Map<Deposit, Route>();
  /** Made at the first look, then kept: it holds arrays as big as the map. */
  private pathFinder: PathFinder | null = null;

  /** The scout of slot `slot`. */
  public constructor(private readonly slot: number) {}

  /** True when the island has no `ground` outside the other players' home areas: no mine can stand on it now. */
  public nowhere(world: World, ground: TileType): boolean {
    return this.mineable(world, ground).length === 0;
  }

  /**
   * The patches of `ground` the slot may mine, each with its tiles nearest the Keep first: those nearer its own home
   * than any enemy's lead, by their distance from the Keep, and the others follow the same way.
   */
  public best(world: World, ground: TileType, snapshot: RealmSnapshot): readonly Deposit[] {
    const area = world.homeAreas.find((a) => a.slot === this.slot);
    if (area === undefined) return [];
    this.renew(world);
    const centre = searchCentre(area, snapshot);
    const known = this.sorted.get(ground);
    if (known !== undefined && known.centre.tx === centre.tx && known.centre.ty === centre.ty) return known.deposits;
    const enemies = enemiesOf(world, this.slot);
    const rivals = world.homeAreas.filter(({ slot }) => enemies.includes(slot)).map(({ cx, cy }) => ({ tx: cx, ty: cy }));
    const ranked = this.mineable(world, ground).map(({ tiles }) => {
      const near = [...tiles].sort((a, b) => gap2(a, centre) - gap2(b, centre) || a.ty - b.ty || a.tx - b.tx);
      const gap = gap2(near[0]!, centre);
      const contested = rivals.some((home) => gap2(near[0]!, home) < gap);
      return { deposit: { ground, tiles: near }, gap, contested };
    });
    ranked.sort((a, b) => Number(a.contested) - Number(b.contested) || a.gap - b.gap); // stable: ties keep map order
    const deposits = ranked.map(({ deposit }) => deposit);
    this.sorted.set(ground, { centre, deposits });
    return deposits;
  }

  /**
   * Whether a worker can walk from the Keep to `deposit`, searching as far as workers do. The answer is kept for
   * `AI_CONFIG.dropRetryTicks`, since walls and buildings come and go. True before the Keep stands.
   */
  public reachable(world: World, deposit: Deposit, snapshot: RealmSnapshot): boolean {
    const known = this.routes.get(deposit);
    if (known !== undefined && snapshot.tick - known.tick < AI_CONFIG.dropRetryTicks) return known.open;
    if (snapshot.keep === null) return true;
    const start = firstAccessTile(world, snapshot.keep);
    this.pathFinder ??= new PathFinder(world.map.width, world.map.height);
    const open = start !== null &&
      this.pathFinder.findWith(start, deposit.tiles, ownerWalkClass(world, this.slot), WalkMode.Ground) !== null;
    this.routes.set(deposit, { open, tick: snapshot.tick });
    return open;
  }

  /** Forgets the patches once a home area has changed size. */
  private renew(world: World): void {
    if (this.areas === world.homeAreas) return;
    this.areas = world.homeAreas;
    this.allowed.clear();
    this.sorted.clear();
    this.routes.clear();
  }

  /** The patches of `ground` with a tile outside every other slot's home area. */
  private mineable(world: World, ground: TileType): readonly Deposit[] {
    this.renew(world);
    let deposits = this.allowed.get(ground);
    if (deposits === undefined) {
      const others = world.homeAreas.filter(({ slot }) => slot !== this.slot);
      deposits = depositsOf(world.map, ground).filter(({ tiles }) =>
        tiles.some(({ tx, ty }) => !others.some((area) => tileInArea(area, tx, ty))),
      );
      this.allowed.set(ground, deposits);
    }
    return deposits;
  }
}

/** Squared distance between two tiles. */
function gap2(a: TileCoord, b: TileCoord): number {
  return (a.tx - b.tx) ** 2 + (a.ty - b.ty) ** 2;
}
