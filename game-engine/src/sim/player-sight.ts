// The home player's fog of war: where their and their allies' units, workers and buildings look, what they have explored, and the
// buildings of others as they last saw them. It only reads the world, which never asks it: no rule depends on it.
import { darknessAt } from './daylight';
import { Footprint } from './footprint';
import type { MapObject } from './map-object';
import { OBJECT_KINDS } from './object-kind';
import type { Owner } from './owner';
import type { Sight } from './sight';
import { SIGHT_CONFIG } from './sight-config';
import { SightMap } from './sight-map';
import type { World } from './world';

export class PlayerSight implements Sight {
  private readonly tiles: SightMap;
  /** Whether an owner is the home player or an ally, who share what they see. */
  private readonly ours: (owner: Owner | undefined) => boolean;
  private readonly remembered = new Map<number, MapObject>();
  /** How far each of our home areas has been explored, by slot, so the land an upgraded Keep adds is explored too. */
  private readonly charted = new Map<number, number>();
  private revealed: boolean;
  private lookTick = -1;
  private changes = 0;

  /** The view of `world`'s home player and their allies, who has looked around once. Without a home area everything is in sight. */
  public constructor(world: World) {
    this.tiles = new SightMap(world.map.width, world.map.height);
    this.ours = (owner) => world.allied(owner, world.homeSlot);
    const areas = world.homeAreas.filter((each) => this.ours(each.slot));
    this.revealed = areas.length === 0;
    this.refresh(world);
  }

  /** See `Sight.version`; it goes up with every look around. */
  public get version(): number {
    return this.changes;
  }

  /** True once the whole map is shown. */
  public get isRevealed(): boolean {
    return this.revealed;
  }

  /** Looks around in `world` when a look is due. Call once per frame, after ticking and before drawing. */
  public refresh(world: World): void {
    const now = world.tickCount;
    if (this.lookTick >= 0 && now - this.lookTick < SIGHT_CONFIG.refreshTicks) return;
    this.lookTick = now;
    this.changes++;
    if (!this.revealed) this.lookAround(world, now);
    this.remember(world);
  }

  /** Shows the whole map from now on. Call when the match is over for the player. */
  public reveal(world: World): void {
    if (this.revealed) return;
    this.revealed = true;
    this.changes++;
    this.remember(world);
  }

  public sees(x: number, y: number): boolean {
    return this.revealed || this.tiles.seenSince(x, y, this.lookTick - SIGHT_CONFIG.lingerTicks);
  }

  public explored(x: number, y: number): boolean {
    return this.revealed || this.tiles.everSeen(x, y);
  }

  public seesFigure(owner: Owner | undefined, x: number, y: number): boolean {
    return this.ours(owner) || this.sees(x, y);
  }

  public seesObject(object: MapObject): boolean {
    if (this.revealed || this.ours(object.owner)) return true;
    for (const { tx, ty } of Footprint.of(object.kind, object.tx, object.ty).tiles()) if (this.sees(tx, ty)) return true;
    return false;
  }

  public knows(object: MapObject): boolean {
    return this.ours(object.owner) || this.remembered.has(object.id);
  }

  /** The buildings the player knows of, as last seen: some may be gone or changed by now. For the minimap. */
  public buildings(): Iterable<MapObject> {
    return this.remembered.values();
  }

  private lookAround(world: World, now: number): void {
    const c = SIGHT_CONFIG;
    const share = 1 - (1 - c.nightShare) * darknessAt(now);
    const reach = (radius: number): number => Math.floor(radius * share + 0.5);
    for (const area of world.homeAreas) {
      if (!this.ours(area.slot)) continue;
      const grown = area.radius > (this.charted.get(area.slot) ?? 0);
      if (!grown && world.openingOf(area.slot)?.phase !== 'opening') continue;
      this.tiles.look(area.cx, area.cy, area.radius + c.homeMargin, now);
      if (grown) this.charted.set(area.slot, area.radius);
    }
    for (const unit of world.units()) {
      if (this.ours(unit.owner)) this.tiles.look(unit.tx, unit.ty, reach(c.units[unit.kind] ?? c.unit), now);
    }
    for (const peasant of world.peasants()) {
      if (this.ours(peasant.owner)) this.tiles.look(peasant.tx, peasant.ty, reach(c.worker), now);
    }
    for (const object of world.objects()) {
      if (!this.ours(object.owner)) continue;
      const { width, height } = OBJECT_KINDS[object.kind];
      const radius = c.buildings[object.kind] ?? c.building;
      this.tiles.look(object.tx + Math.floor(width / 2), object.ty + Math.floor(height / 2), reach(radius), now);
    }
  }

  /** Brings the remembered buildings in line with those in sight. */
  private remember(world: World): void {
    for (const [id, object] of this.remembered) {
      if (!world.objectById(id) && this.seesObject(object)) this.remembered.delete(id);
    }
    for (const object of world.objects()) {
      if (object.owner !== undefined && this.seesObject(object)) this.remembered.set(object.id, object);
    }
  }
}
