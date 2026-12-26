// The world changes a layer has heard of but not drawn yet, kept until the layer's next update; changes to other
// players' buildings out of the player's sight are kept until their place comes into sight.
import type { MapObject } from '../sim/map-object';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { World } from '../sim/world';
import type { WorldChange } from '../sim/world-command';

export class WorldChangeQueue {
  private readonly pending: WorldChange[] = [];
  /** What happened out of sight to each building, by id, oldest first. */
  private readonly unseen = new Map<number, WorldChange[]>();
  private readonly unsubscribe: () => void;
  private sightVersion = -1;

  /** Starts collecting the changes of `world` as `sight` sees them. Create in a layer's constructor. */
  public constructor(world: World, private readonly sight: Sight = ALL_SEEN) {
    this.unsubscribe = world.onChange(this.onChange);
  }

  /** Hands every object already standing in `world` to `add`, those out of sight later, as added. Call once, at first. */
  public standing(world: World, add: (object: MapObject) => void): void {
    for (const object of world.objects()) {
      if (this.shows(object)) add(object);
      else this.unseen.set(object.id, [{ type: 'added', object }]);
    }
  }

  /** Hands every change since the last drain that is in sight to `handle`, oldest first, then forgets them. Call from `update`. */
  public drain(handle: (change: WorldChange) => void): void {
    this.drainUnseen(handle);
    for (const change of this.pending) {
      const waiting = this.unseen.get(change.object.id);
      if (!waiting && this.shows(change.object)) handle(change);
      else if (!waiting) this.unseen.set(change.object.id, [change]);
      // Built and gone again without being seen: it never was, as far as the player knows.
      else if (change.type === 'removed' && waiting[0].type === 'added') this.unseen.delete(change.object.id);
      else waiting.push(change);
    }
    this.pending.length = 0;
  }

  /** Stops collecting and drops the changes not drained yet. Call from the layer's `dispose`. */
  public dispose(): void {
    this.unsubscribe();
    this.pending.length = 0;
    this.unseen.clear();
  }

  private drainUnseen(handle: (change: WorldChange) => void): void {
    if (this.unseen.size === 0 || this.sight.version === this.sightVersion) return;
    this.sightVersion = this.sight.version;
    for (const [id, changes] of this.unseen) {
      if (!this.shows(changes[changes.length - 1].object)) continue;
      this.unseen.delete(id);
      for (const change of changes) handle(change);
    }
  }

  /** Trees and stumps, which nobody owns, always show: a whole wood falling at once on discovery would look odd. */
  private shows(object: MapObject): boolean {
    return object.owner === undefined || this.sight.seesObject(object);
  }

  private readonly onChange = (change: WorldChange): void => {
    this.pending.push(change);
  };
}
