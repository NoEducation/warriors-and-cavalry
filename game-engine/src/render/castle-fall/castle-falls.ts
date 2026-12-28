// Which castles have fallen and how each of their buildings burns: a Keep that falls in a war sets fire to everything
// its owner built. A player who left the match, whose Keep still stood, just goes: nothing of theirs burns.
import { TICKS_PER_SECOND } from '../../sim/game-time';
import { Footprint } from '../../sim/footprint';
import type { MapObject } from '../../sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { World } from '../../sim/world';
import { type BurnTimes, burnTimes, collapsed, FALL_CONFIG } from './fall-timeline';

/** A building of a fallen castle. */
export interface BurningBuilding extends BurnTimes {
  readonly object: MapObject;
  /** The middle of its footprint. */
  readonly x: number;
  readonly z: number;
}

/** Where and when a castle fell: its Keep's middle, in seconds of game time. */
interface Fall {
  readonly x: number;
  readonly z: number;
  readonly seconds: number;
}

export class CastleFalls {
  /** Buildings lost since the last update whose owner was out by then, in the order they went. */
  private readonly lost: MapObject[] = [];
  /** Slot to its castle's fall; null for a player who left, whose castle does not burn. */
  private readonly falls = new Map<number, Fall | null>();
  private readonly fires = new Map<number, BurningBuilding>();
  /** The fires by the tiles their buildings stood on; see `key`. */
  private readonly byTile = new Map<number, BurningBuilding>();
  private readonly unsubscribe: () => void;
  private lingered = 0;
  private now = 0;
  private changeCount = 0;
  private ended = false;

  /** Starts to follow `world`. Create once per world, before the layers that show it. */
  public constructor(world: World) {
    // Asked at that very moment: a building lost earlier in the same frame did not fall with the castle.
    this.unsubscribe = world.onChange(({ type, object }) => {
      if (type === 'removed' && object.owner !== undefined && world.outcome.out.includes(object.owner)) this.lost.push(object);
    });
  }

  /** The fire's clock: game time in seconds, as of the last `update`. */
  public get seconds(): number {
    return this.now;
  }

  /** Goes up whenever a building catches fire or its ruin is gone. */
  public get version(): number {
    return this.changeCount;
  }

  /** Every building burning, about to, or lying in ruins. */
  public burning(): Iterable<BurningBuilding> {
    return this.fires.values();
  }

  /** The fire of building `id`; undefined when it was not lost with its castle or is long gone. */
  public fireOf(id: number): BurningBuilding | undefined {
    return this.fires.get(id);
  }

  /** How far the burning building that stood on tile (tx, ty) has come down, from 0 to 1; 0 where none did. */
  public collapsedAt(tx: number, ty: number): number {
    const fire = this.byTile.get(key(tx, ty));
    return fire ? collapsed(fire, this.now) : 0;
  }

  /** True when `slot`'s castle fell in flames. */
  public hasFallen(slot: number): boolean {
    return Boolean(this.falls.get(slot));
  }

  /** Notices what fell since the last call. Call once per frame, before the layers are updated. */
  public update(world: World, tickFraction: number): void {
    this.now = (world.tickCount + tickFraction) / TICKS_PER_SECOND + this.lingered;
    for (const object of this.lost) this.lose(object);
    this.lost.length = 0;
    if (world.outcome.phase === 'ended' && !this.ended) this.burnLast(world);
    for (const [id, fire] of this.fires) {
      if (this.now - fire.from < FALL_CONFIG.gone) continue;
      this.fires.delete(id);
      for (const [tile, on] of this.byTile) if (on === fire) this.byTile.delete(tile);
      this.changeCount++;
    }
  }

  /** Lets the fires burn on for `seconds` while the game itself has stopped at its end. Call before `update`. */
  public linger(seconds: number): void {
    this.lingered += seconds;
  }

  /** Stops following the world. Call once. */
  public dispose(): void {
    this.unsubscribe();
    this.lost.length = 0;
    this.fires.clear();
    this.byTile.clear();
  }

  /** Building `object` went, its owner being out. The Keep goes first when it was beaten, and last when its player left. */
  private lose(object: MapObject): void {
    const slot = object.owner!;
    if (!this.falls.has(slot)) {
      this.falls.set(slot, object.kind === ObjectKind.Keep ? { ...middle(object), seconds: this.now } : null);
    }
    this.ignite(object, false);
  }

  /** The match is over, so the rules leave the last castles standing without their Keeps: they burn all the same. */
  private burnLast(world: World): void {
    this.ended = true;
    for (const object of world.objects()) if (object.owner !== undefined) this.ignite(object, true);
  }

  private ignite(object: MapObject, standing: boolean): void {
    const fall = this.falls.get(object.owner!);
    if (!fall || this.fires.has(object.id)) return;
    const { x, z } = middle(object);
    const distance = object.kind === ObjectKind.Keep ? 0 : Math.hypot(x - fall.x, z - fall.z);
    const fire = { object, x, z, ...burnTimes(object.id, distance, fall.seconds) };
    this.fires.set(object.id, fire);
    // One that still stands (see `burnLast`) carries what is on it.
    if (!standing) for (const tile of Footprint.of(object.kind, object.tx, object.ty).tiles()) this.byTile.set(key(tile.tx, tile.ty), fire);
    this.changeCount++;
  }
}

function middle(object: MapObject): { readonly x: number; readonly z: number } {
  const { width, height } = OBJECT_KINDS[object.kind];
  return { x: object.tx + width / 2, z: object.ty + height / 2 };
}

/** One number for a tile; maps are far smaller than this. */
function key(tx: number, ty: number): number {
  return ty * 65536 + tx;
}
