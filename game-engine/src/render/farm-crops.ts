// The wheat on every farm: it grows from stubble to full height and ripens from green to gold over each production cycle.
import * as THREE from 'three';
import { TICKS_PER_SECOND } from '../sim/game-time';
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { World } from '../sim/world';
import { WheatFarmShape } from './buildings/wheat-farm-shape';
import { floorHeight } from './floor-height';
import { wheatGeometry, wheatMaterial, type WindClock } from './wheat-geometry';
import { WorldChangeQueue } from './world-change-queue';
import type { WorldLayer } from './world-layer';

/** Crop growth tuning. */
export const FARM_CROP_CONFIG = Object.freeze({
  /** Crop height right after a harvest. */
  stubbleHeight: 0.05,
  /** Crop height at the end of a cycle. */
  fullHeight: 0.6,
  /** The crop's colour at points of its growth: cut stubble, young shoots, tall green, turning, ripe. */
  colors: Object.freeze([[0, 0x6f5f39], [0.14, 0x55702e], [0.5, 0x71853a], [0.75, 0xa89a52], [1, 0xcfae66]]) as ReadonlyArray<readonly [number, number]>,
});
/** The wind repeats after this many seconds, which keeps the shader's clock small; every gust fits it a whole number of times. */
const WIND_LOOP = 20 * Math.PI;

/** The crop of one farm and the progress it currently shows. */
interface Crop {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshLambertMaterial;
  shownProgress: number;
}

export class FarmCrops implements WorldLayer {
  /** Add this to the scene; holds one crop mesh per wheat farm. */
  public readonly object = new THREE.Group();
  /** The rows of a field one unit tall standing on y = 0; each crop scales them to its height. */
  private readonly geometry: THREE.BufferGeometry;
  private readonly wind: WindClock = { value: 0 };
  private readonly crops = new Map<number, Crop>();
  /** Length of a wheat farm's production cycle; a crop is ripe at the end of it. */
  private readonly cycleTicks = OBJECT_KINDS[ObjectKind.WheatFarm].production?.cycleTicks ?? 1;
  private readonly changes: WorldChangeQueue;

  /** Shows a crop on every wheat farm of `world` and follows the farms placed and demolished until `dispose`. */
  public constructor(world: World, private readonly sight: Sight = ALL_SEEN) {
    const { width, height } = OBJECT_KINDS[ObjectKind.WheatFarm];
    this.geometry = wheatGeometry(width, height);
    this.changes = new WorldChangeQueue(world, sight);
    this.changes.standing(world, (object) => this.add(world, object));
  }

  /**
   * Adds and removes crops for the farms placed in or demolished from `world` since the last call, then sets each
   * crop's height and colour from its farm's cycle progress and moves the wind on. Call once per frame.
   */
  public update(world: World, tickFraction = 0): void {
    this.wind.value = ((world.tickCount + tickFraction) / TICKS_PER_SECOND) % WIND_LOOP;
    this.changes.drain((change) => {
      if (change.type === 'added') this.add(world, change.object);
      else if (change.type === 'removed') this.remove(change.object.id);
    });
    for (const [id, crop] of this.crops) {
      const progress = world.productionProgress(id);
      if (progress === null || progress === crop.shownProgress) continue;
      const farm = world.objectById(id);
      if (farm && !this.sight.seesObject(farm)) continue; // as last seen
      this.show(crop, progress / this.cycleTicks);
      crop.shownProgress = progress;
    }
  }

  /** Stops following the world and frees the crops' materials and shared geometry. Call after removing `object`. */
  public dispose(): void {
    this.changes.dispose();
    for (const id of [...this.crops.keys()]) this.remove(id);
    this.geometry.dispose();
  }

  /** Ignores objects that are not wheat farms. A new crop starts as stubble. */
  private add(world: World, object: MapObject): void {
    if (object.kind !== ObjectKind.WheatFarm) return;
    const material = wheatMaterial(this.wind);
    const mesh = new THREE.Mesh(this.geometry, material);
    const y = floorHeight(world.map, object.kind, object.tx, object.ty) + WheatFarmShape.soilTop;
    mesh.position.set(object.tx, y, object.ty);
    const crop: Crop = { mesh, material, shownProgress: 0 };
    this.show(crop, 0);
    this.crops.set(object.id, crop);
    this.object.add(mesh);
  }

  private remove(id: number): void {
    const crop = this.crops.get(id);
    if (!crop) return;
    this.crops.delete(id);
    this.object.remove(crop.mesh);
    crop.material.dispose(); // the geometry is shared
  }

  /** Shows `growth` (0 = just cut, 1 = ripe) as height and colour. */
  private show(crop: Crop, growth: number): void {
    const { stubbleHeight, fullHeight, colors } = FARM_CROP_CONFIG;
    crop.mesh.scale.y = stubbleHeight + (fullHeight - stubbleHeight) * growth;
    const next = Math.max(1, colors.findIndex(([at]) => at >= growth));
    const [[from, before], [to, after]] = [colors[next - 1], colors[next]];
    crop.material.color.set(before).lerp(new THREE.Color(after), Math.min(1, (growth - from) / (to - from)));
  }
}
