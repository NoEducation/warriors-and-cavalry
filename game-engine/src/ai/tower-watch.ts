// The tower watch: keeps idle Archers posted on the slot's own Towers, where they shoot from height.
import { Footprint } from '../sim/footprint';
import type { MapObject } from '../sim/map-object';
import { ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import { UnitKind } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import type { RealmSnapshot } from './realm-snapshot';
import { isTower } from '../sim/tower-kind';

/** Posts up to `AI_CONFIG.towerArchers` Archers on each manned Tower and replaces those lost; its state is plain data. */
export class TowerWatch {
  /** The posted Archers' ids. */
  private readonly ids = new Set<number>();
  /** Each posted Archer's Tower id, by Archer id. */
  private readonly towerOf = new Map<number, number>();

  /** The ids of the Archers posted on towers; the war planner and the home defence leave them be. */
  public get posted(): ReadonlySet<number> {
    return this.ids;
  }

  /**
   * The watch's `orderMove` commands for this think (none when the profile has no `walls`). A posted Archer stays
   * posted while it lives, its Tower stands and it stands on the Tower, walks to a tile of it, or stands idle (then,
   * off the Tower, it is ordered back); any other order lets it go. Each Tower to be manned (see `manned`) short of
   * `AI_CONFIG.towerArchers` takes idle Archers outside `busy` (the attack group) and not yet posted, lowest ids
   * first, each ordered alone to a footprint tile (row by row) no other of its Archers stands on, walks to or was sent
   * to this think. Call once per think, before the home defence and the war planner.
   */
  public commands(
    snapshot: RealmSnapshot,
    profile: LevelProfile,
    busy: ReadonlySet<number>,
    first: readonly TileCoord[] = [],
  ): WorldCommand[] {
    if (!profile.walls) return [];
    const towers = this.manned(snapshot, first);
    const archers = snapshot.soldiers.filter((s) => s.kind === UnitKind.Archer);
    this.release(towers, archers);
    const commands: WorldCommand[] = [];
    const free = archers.filter((s) => s.order === 'idle' && !busy.has(s.id) && !this.ids.has(s.id));
    for (const tower of towers) {
      const footprint = Footprint.of(tower.kind, tower.tx, tower.ty);
      const mine = archers.filter((s) => this.towerOf.get(s.id) === tower.id);
      const astray = (s: UnitView): boolean => s.order === 'idle' && !footprint.covers(s.tx, s.ty);
      const claimed = mine.filter((s) => !astray(s)).map((s) => this.goal(s));
      const send = (archer: UnitView): void => {
        const tiles = [...footprint.tiles()];
        const tile = tiles.find((t) => !claimed.some((c) => c.tx === t.tx && c.ty === t.ty)) ?? tiles[0]!;
        claimed.push(tile);
        commands.push({ type: 'orderMove', unitIds: [archer.id], tx: tile.tx, ty: tile.ty });
      };
      mine.filter(astray).forEach(send);
      for (let count = mine.length; count < AI_CONFIG.towerArchers && free.length > 0; count++) {
        const archer = free.shift()!;
        this.ids.add(archer.id);
        this.towerOf.set(archer.id, tower.id);
        send(archer);
      }
    }
    return commands;
  }

  /**
   * The own Towers to man: those with their footprint corner in `first`, in that order, then the others by id; as many as
   * `AI_CONFIG.towersManned`, and one per `AI_CONFIG.soldiersPerTower` soldiers when that is more.
   */
  private manned(snapshot: RealmSnapshot, first: readonly TileCoord[]): MapObject[] {
    const rank = (tower: MapObject): number => {
      const index = first.findIndex(({ tx, ty }) => tx === tower.tx && ty === tower.ty);
      return index < 0 ? first.length : index;
    };
    const towers = snapshot.buildings.filter((b) => isTower(b.kind));
    const count = Math.max(AI_CONFIG.towersManned, Math.floor(snapshot.soldiers.length / AI_CONFIG.soldiersPerTower));
    return towers.sort((a, b) => rank(a) - rank(b) || a.id - b.id).slice(0, count);
  }

  /** Lets go of posted Archers that died, lost their Tower, or were given another order. */
  private release(towers: readonly MapObject[], archers: readonly UnitView[]): void {
    const kept = archers.filter((s) => {
      if (!this.ids.has(s.id)) return false;
      const tower = towers.find((t) => t.id === this.towerOf.get(s.id));
      if (tower === undefined) return false;
      const footprint = Footprint.of(tower.kind, tower.tx, tower.ty);
      return footprint.covers(s.tx, s.ty) ? s.order !== 'attack' : this.onTheWay(s, footprint);
    });
    const towerOf = new Map(kept.map((s) => [s.id, this.towerOf.get(s.id)!] as const));
    this.ids.clear();
    this.towerOf.clear();
    for (const [id, tower] of towerOf) {
      this.ids.add(id);
      this.towerOf.set(id, tower);
    }
  }

  /** True for an Archer off its Tower that walks to a tile of it or stands idle (to be ordered back). */
  private onTheWay(archer: UnitView, footprint: Footprint): boolean {
    return archer.order === 'idle' || (archer.order === 'move' && footprint.covers(archer.moveTx, archer.moveTy));
  }

  /** The tile `archer` walks to, or stands on when it does not walk. */
  private goal(archer: UnitView): TileCoord {
    return archer.order === 'move' ? { tx: archer.moveTx, ty: archer.moveTy } : { tx: archer.tx, ty: archer.ty };
  }
}
