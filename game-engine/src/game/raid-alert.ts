// Watches the raids and, when a new wave appears, shows the raid warning pointing from the player's home toward the
// new raiders for a while.
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { RAIDERS } from '../sim/owner';
import type { World } from '../sim/world';
import { type CompassName, compassName, screenAngleDeg } from '../ui/compass-math';

/** A direction on the map, y growing southward. */
interface MapDirection {
  readonly dx: number;
  readonly dy: number;
}

/** A position on the map, in tiles. */
interface MapPoint {
  readonly x: number;
  readonly y: number;
}

/** What the alert drives: `RaidWarning`. */
export interface RaidWarningView {
  show(from: CompassName, raiders: number, flank?: CompassName): void;
  pointAt(angleDeg: number): void;
  hide(): void;
}

export class RaidAlert {
  /** The wave number seen last frame. */
  private lastWave = 0;
  /** Raiders alive last frame, by id: the raiders of a new wave are the ones not among them. */
  private known = new Set<number>();
  /** Where the shown warning points; null while none is shown. */
  private direction: MapDirection | null = null;
  /** The `performance.now()` time at which the warning goes away. */
  private hideAt = 0;

  /** Shows its warnings on `warning`, each for `seconds`. */
  public constructor(
    private readonly warning: RaidWarningView,
    private readonly seconds: number,
  ) {}

  /**
   * Shows the warning when `world` has sent a new wave since the last call, keeps its arrow turned for a camera at
   * `heading` (`CameraRig.heading`) and hides it once its time is up, `now` being a `performance.now()` reading. Call
   * every frame, after ticking.
   */
  public update(world: World, heading: number, now: number): void {
    const wave = world.raids.wave;
    const raiders = [...world.units()].filter((unit) => unit.owner === RAIDERS);
    if (wave > this.lastWave) {
      const fresh = raiders.filter((unit) => !this.known.has(unit.id));
      this.warn(world, fresh.length > 0 ? fresh : raiders, now);
    }
    this.lastWave = wave;
    this.known = new Set(raiders.map((unit) => unit.id));
    if (!this.direction) return;
    if (now >= this.hideAt) this.hideWarning();
    else this.warning.pointAt(screenAngleDeg(this.direction.dx, this.direction.dy, heading));
  }

  /** Hides the warning and forgets the raids seen. Call on a new map, before the first `update` with it. */
  public reset(): void {
    this.lastWave = 0;
    this.known.clear();
    this.hideWarning();
  }

  private hideWarning(): void {
    this.direction = null;
    this.warning.hide();
  }

  /** Points the warning from the player's home toward the centre of `raiders`; nothing when there are none. */
  private warn(world: World, raiders: ReadonlyArray<{ readonly tx: number; readonly ty: number }>, now: number): void {
    if (raiders.length === 0) return;
    const home = this.home(world);
    const dx = raiders[0].tx - home.x;
    const dy = raiders[0].ty - home.y;
    const second = raiders[Math.floor(raiders.length / 2)];
    const flank = world.raids.wave % 10 === 0 &&
      Math.max(Math.abs(second.tx - raiders[0].tx), Math.abs(second.ty - raiders[0].ty)) >= 8
      ? compassName(second.tx - home.x, second.ty - home.y) : undefined;
    if (dx === 0 && dy === 0) return;
    this.direction = { dx, dy };
    this.hideAt = now + this.seconds * 1000;
    this.warning.show(compassName(dx, dy), raiders.length, flank);
  }

  /** The player's home area centre, else the first Keep's centre, else the map centre, as a map position. */
  private home(world: World): MapPoint {
    const area = world.homeAreas.find((a) => a.slot === world.homeSlot);
    if (area) return { x: area.cx + 0.5, y: area.cy + 0.5 };
    const { width, height } = OBJECT_KINDS[ObjectKind.Keep];
    for (const object of world.objects()) {
      if (object.kind === ObjectKind.Keep) return { x: object.tx + width / 2, y: object.ty + height / 2 };
    }
    return { x: world.map.width / 2, y: world.map.height / 2 };
  }
}
