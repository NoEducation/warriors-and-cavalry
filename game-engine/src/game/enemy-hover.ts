// While soldiers are selected: finds the enemy under the cursor, by its drawn body, and shows that a right click attacks it.
import * as THREE from 'three';
import type { Pointer } from '../input/pointer';
import type { TargetMarks } from '../render/target-marks';
import { TILE_HIGHLIGHT_CONFIG, type TileHighlight } from '../render/tile-highlight';
import { walkHeight } from '../render/walk-height';
import type { WallTargetHighlight } from '../render/wall-target-highlight';
import { Footprint } from '../sim/footprint';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { TileCoord } from '../sim/tile-coord';
import { isMounted } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { attackTargetAt, canAttack } from './attack-target';

/** How close to a figure the cursor has to be; frozen, tune by editing the source. */
export const ENEMY_PICK_CONFIG = Object.freeze({
  /** A figure is picked as a post from its feet to this height, in tiles. */
  height: 0.95,
  /** How much taller a horseman is. */
  horseHeight: 0.5,
  /** How far beside the post still counts, plus `perDistance` for each tile the camera is away, so far figures stay easy to hit. */
  radius: 0.3,
  perDistance: 0.008,
  /** A figure this much farther than the ground or wall under the cursor stands behind it. */
  behind: 1.5,
});

/** What the hover reads and draws on; owned elsewhere. */
export interface EnemyHoverTargets {
  readonly pointer: Pointer;
  readonly marks: TargetMarks;
  readonly outline: TileHighlight;
  readonly wallHighlight: WallTargetHighlight;
  /** The selected unit ids, none while a build tool is chosen. */
  readonly commanded: () => readonly number[];
  /** The tile a right click orders to: the lit wall walk tile, else the tile under the cursor. */
  readonly orderTile: () => TileCoord | null;
  /** Where `unit` is drawn this frame, into `out`; false while it is not shown. */
  readonly shownAt: (world: World, unit: UnitView, out: THREE.Vector3) => boolean;
  /** Tells whether the cursor is over something to attack. */
  readonly onAim: (aiming: boolean) => void;
  readonly sight?: () => Sight;
}

export class EnemyHover {
  private aimedId = 0;
  private aiming = false;
  private readonly raycaster = new THREE.Raycaster();
  private readonly feet = new THREE.Vector3();
  private readonly head = new THREE.Vector3();
  private readonly onRay = new THREE.Vector3();

  /** Shows what a right click attacks on `targets`. */
  public constructor(private readonly targets: EnemyHoverTargets) {}

  /** The living enemy soldier whose figure was under the cursor at the last update, or null. Read when handling a click. */
  public aimed(world: World): UnitView | null {
    const unit = world.unitById(this.aimedId);
    return unit && unit.hitPoints > 0 ? unit : null;
  }

  /** True when a right click would have attacked something at the last update. */
  public get attacking(): boolean {
    return this.aiming;
  }

  /** Finds and lights the enemy under the cursor in `world`. Call once per frame, after the world view and `WallTargetHover`. */
  public update(camera: THREE.Camera, world: World): void {
    const { pointer, commanded, orderTile, marks, sight = () => ALL_SEEN } = this.targets;
    const ndc = pointer.ndc;
    const unitIds = commanded();
    const tile = ndc && unitIds.length > 0 ? orderTile() : null;
    const aimed = ndc && unitIds.length > 0 ? this.pick(ndc, camera, world, tile) : null;
    this.aimedId = aimed?.id ?? 0;
    const at = tile ?? aimed;
    const found = at ? attackTargetAt(world, unitIds, at, aimed, sight()) : null;
    const target = found && canAttack(world, unitIds, found) ? found : null;
    marks.aimAt(target);
    if (target?.unit) {
      this.targets.outline.hide();
      this.targets.wallHighlight.hide();
    } else if (target?.building && !this.targets.wallHighlight.object.visible) {
      const { kind, tx, ty } = target.building;
      this.targets.outline.showFootprint(world.map, Footprint.of(kind, tx, ty), TILE_HIGHLIGHT_CONFIG.attack);
    }
    if (this.aiming !== (target !== null)) this.targets.onAim((this.aiming = target !== null));
  }

  /** Forgets the enemy; it belongs to the old map. Call when a new map is loaded. */
  public reset(): void {
    this.aimedId = 0;
    this.targets.marks.aimAt(null);
    if (this.aiming) this.targets.onAim((this.aiming = false));
  }

  /** The shown enemy whose body the cursor's ray passes closest to, if close enough and not behind `tile`; else null. */
  private pick(ndc: THREE.Vector2Like, camera: THREE.Camera, world: World, tile: TileCoord | null): UnitView | null {
    const c = ENEMY_PICK_CONFIG;
    this.raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
    const { ray } = this.raycaster;
    const limit = tile ? this.distanceToTile(world, tile, ray) + c.behind : Infinity;
    let best: UnitView | null = null;
    let bestMiss = 1;
    for (const unit of world.units()) {
      if (world.allied(unit.owner, world.homeSlot) || unit.hitPoints <= 0 || !this.targets.shownAt(world, unit, this.feet)) continue;
      this.head.copy(this.feet).y += c.height + (isMounted(unit.kind) ? c.horseHeight : 0);
      const miss = Math.sqrt(ray.distanceSqToSegment(this.feet, this.head, this.onRay));
      const distance = this.onRay.distanceTo(ray.origin);
      const share = miss / (c.radius + c.perDistance * distance);
      if (distance <= limit && share < bestMiss) [best, bestMiss] = [unit, share];
    }
    return best;
  }

  /** How far along `ray` the middle of `tile`, on the ground or on the wall there, lies. */
  private distanceToTile(world: World, { tx, ty }: TileCoord, ray: THREE.Ray): number {
    this.onRay.set(tx + 0.5, walkHeight(world, tx, ty), ty + 0.5);
    return this.onRay.sub(ray.origin).dot(ray.direction);
  }
}
