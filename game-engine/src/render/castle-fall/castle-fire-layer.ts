// The fires of fallen castles: flames, sparks, smoke and dust over every burning building the player sees, the light
// they throw at night, and the ruins they leave for a while.
import * as THREE from 'three';
import { darknessAt } from '../../sim/daylight';
import { OBJECT_KINDS } from '../../sim/object-kind';
import type { Sight } from '../../sim/sight';
import { isWall } from '../../sim/wall-kind';
import type { World } from '../../sim/world';
import { floorHeight } from '../floor-height';
import { groundAt } from '../ground-height-at';
import { flicker, torchChance } from '../night/torch-flame';
import type { TorchLights } from '../night/torch-lights';
import type { WorldLayer } from '../world-layer';
import type { BurningBuilding, CastleFalls } from './castle-falls';
import { burning } from './fall-timeline';
import { firePuffs, PuffKind } from './fire-puffs';
import { type PlacedPuff, PuffMesh } from './puff-mesh';
import { Ruins } from './ruins';

/** Frozen; tune by editing the source. In tiles. */
export const CASTLE_FIRE_CONFIG = Object.freeze({
  /** How far the light of a burning building reaches, and how much farther for each tile it is wide. */
  reach: 5,
  reachPerTile: 1.2,
  /** How bright it is beside a torch. */
  power: 1.7,
  /** One in so many burning pieces of wall gives light: they stand side by side. */
  wallsPerLight: 4,
});

export class CastleFireLayer implements WorldLayer {
  /** Add this to the scene. */
  public readonly object = new THREE.Group();
  private readonly flames = new PuffMesh('castle-flames', false);
  private readonly smoke = new PuffMesh('castle-smoke', true);
  private readonly ruins = new Ruins();
  private shown: readonly BurningBuilding[] = [];
  private fallsVersion = -1;
  private sightVersion = -1;

  /** Shows the fires of `falls` that `sight` sees, and adds their light to `lights` at night; the caller owns both. */
  public constructor(
    private readonly falls: CastleFalls,
    private readonly lights: TorchLights,
    private readonly sight: Sight,
  ) {
    this.object.add(this.flames.object, this.smoke.object, this.ruins.object);
  }

  /** The buildings whose fire is shown. */
  public get visible(): readonly BurningBuilding[] {
    return this.shown;
  }

  /** Follows the fires. Call once per frame, after `CastleFalls.update` and the torches, which start the lights anew. */
  public update(world: World, tickFraction: number): void {
    this.look(world);
    if (this.shown.length === 0) return;
    const { seconds } = this.falls;
    this.flames.update(seconds);
    this.smoke.update(seconds);
    this.ruins.update(seconds);
    if (darknessAt(world.tickCount + tickFraction) > 0) this.shine(world, seconds);
  }

  /** Frees the models and shaders. Call once. */
  public dispose(): void {
    this.object.clear();
    this.flames.dispose();
    this.smoke.dispose();
    this.ruins.dispose();
  }

  /** Makes the puffs and ruins anew when other fires are in sight than before. */
  private look(world: World): void {
    if (this.fallsVersion === this.falls.version && this.sightVersion === this.sight.version) return;
    this.fallsVersion = this.falls.version;
    this.sightVersion = this.sight.version;
    const seen = [...this.falls.burning()].filter((fire) => this.sight.seesObject(fire.object));
    if (seen.length === this.shown.length && seen.every((fire, i) => fire === this.shown[i])) return;
    this.shown = seen;
    const puffs: PlacedPuff[] = seen.flatMap((fire) => {
      const floor = floorOf(world, fire);
      return firePuffs(fire).map((puff) => ({ ...puff, floor }));
    });
    const solid = (puff: PlacedPuff): boolean => puff.kind === PuffKind.Flame || puff.kind === PuffKind.Spark;
    this.flames.show(puffs.filter(solid));
    this.smoke.show(puffs.filter((puff) => !solid(puff)));
    // A building the rules left standing (the last castle of the match) burns, but has no ruin yet.
    this.ruins.show(seen.filter(({ object }) => !world.objectById(object.id)), (x, z) => groundAt(world.map, x, z));
  }

  private shine(world: World, seconds: number): void {
    const c = CASTLE_FIRE_CONFIG;
    for (const fire of this.shown) {
      const { id, kind } = fire.object;
      if (isWall(kind) && id % c.wallsPerLight !== 0) continue;
      const power = burning(fire, seconds);
      if (power <= 0) continue;
      const reach = c.reach + c.reachPerTile * OBJECT_KINDS[kind].width;
      this.lights.add(fire.x, floorOf(world, fire) + 1, fire.z, reach, c.power * power * flicker(seconds, torchChance(id, 0)));
    }
  }
}

function floorOf(world: World, { object }: BurningBuilding): number {
  return floorHeight(world.map, object.kind, object.tx, object.ty);
}
