// The 3D scene for a world: background, fog, lights, terrain, water, trees, the rocks on mine ground, buildings, production labels, crops, peasants,
// soldiers and raiders, mountain mist, arrows and health bars.
import * as THREE from 'three';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { World } from '../sim/world';
import { ArrowFlights } from './arrow-flights';
import { BuildingLayer } from './building-layer';
import { BuildingMeshFactory } from './building-mesh-factory';
import { CastleFalls } from './castle-fall/castle-falls';
import { CastleFireLayer } from './castle-fall/castle-fire-layer';
import { DepositRocks } from './deposit-rocks';
import { disposeObject } from './dispose-object';
import { FarmCrops } from './farm-crops';
import { FigureView } from './figure-view';
import { GrassLayer } from './grass/grass-layer';
import { HealthBars } from './health-bars';
import { HomeAreaLayer } from './home-area-layer';
import { KingdomFinale } from './kingdom-finale';
import { MillSails } from './mill-sails';
import { TorchLayer } from './night/torch-layer';
import { TorchLights } from './night/torch-lights';
import { MountainMist } from './mountain-mist';
import { AnimalLayer } from './animal-layer';
import { BirdFlocks } from './bird-flocks';
import { PeasantLayer } from './peasant-layer';
import { SCENE_LOOK_CONFIG } from './scene-look';
import { ProductionLabels } from './production-labels';
import { SkyClock } from './sky-clock';
import { type TerrainChunkData, TerrainMeshBuilder } from './terrain-mesh-builder';
import { StumpLayer } from './stump-layer';
import { TreeLayer } from './tree-layer';
import { TreeShadowLayer } from './tree-shadow-layer';
import { UnitLayer } from './unit-layer';
import { WaterLayer } from './water-layer';
import type { WorldLayer } from './world-layer';

/** Longest frame step the fires burn on by at the match's end, in seconds, so a stalled tab does not jump them. */
const MAX_END_STEP = 0.1;

export class WorldView {
  public readonly scene = new THREE.Scene();
  /** The light of the shown world's burning torches, for the pass that lights the picture (see `FogOfWarPass`). */
  public readonly torchLights = new TorchLights();
  /** The hour the shown world is lit at: its own, unless one is held. */
  public readonly sky = new SkyClock();
  private readonly terrainBuilder = new TerrainMeshBuilder();
  private readonly buildingFactory = new BuildingMeshFactory();
  private terrainChunks: THREE.Group | null = null;
  /** Water, tree shadows, trees, buildings, production labels, crops and peasants of the shown world, in drawing order; empty at first. */
  private readonly layers: WorldLayer[] = [];
  private readonly effects = new KingdomFinale();
  private unitLayer: UnitLayer | null = null;
  private grass: GrassLayer | null = null;
  private trees: TreeLayer | null = null;
  private figureView = new FigureView();
  private readonly eye = new THREE.Vector3();
  private readonly feet = new THREE.Vector3();
  private fadedAt = 0;
  /** The castles that fell in the shown world and burn. */
  private falls: CastleFalls | null = null;
  /** The clock of the match's end, when no ticks move the fires on. */
  private readonly endClock = new THREE.Clock(false);

  /** Creates the scene with background, fog and lights; no world is shown until `showWorld`. */
  public constructor() {
    const look = SCENE_LOOK_CONFIG;
    this.scene.background = new THREE.Color(look.background);
    this.scene.fog = new THREE.Fog(look.fogColor, look.fogNear, look.fogFar);
    // Overcast sky light and a dark earth bounce keep shadowed slopes readable; a low copper sun gives relief.
    this.scene.add(new THREE.HemisphereLight(look.skyLight, look.groundLight, look.hemisphereIntensity));
    this.scene.add(new THREE.AmbientLight(0xffffff, look.ambientIntensity));
    const sun = new THREE.DirectionalLight(look.sunColor, look.sunIntensity);
    sun.position.set(look.sunDirection.x, look.sunDirection.y, look.sunDirection.z); // shines towards the origin (default target)
    this.scene.add(sun);
  }

  /**
   * Replaces everything shown with meshes for `world`: terrain, water, trees and stumps, and buildings, production labels, crops
   * and peasants (which then follow the world passed to `update`). Call on every world load. `terrain` is the map's
   * chunk data from `TerrainMeshBuilder.buildData` when already computed (e.g. in a worker); without it it is built here. Only what `sight` sees
   * or remembers is shown; without one, everything.
   */
  public showWorld(world: World, terrain?: readonly TerrainChunkData[], sight: Sight = ALL_SEEN): void {
    const { map } = world;
    this.clearWorld();
    this.figureView = new FigureView(sight);
    this.terrainChunks = terrain ? this.terrainBuilder.fromData(terrain) : this.terrainBuilder.build(map);
    this.scene.add(this.terrainChunks);
    this.grass = new GrassLayer(world);
    this.trees = new TreeLayer(world);
    const falls = (this.falls = new CastleFalls(world));
    this.layers.push(
      this.grass,
      new WaterLayer(map),
      new TreeShadowLayer(world, this.trees.fade),
      this.trees,
      new StumpLayer(world),
      new DepositRocks(world),
      new HomeAreaLayer(world, sight),
      new BuildingLayer(world, this.buildingFactory, sight, falls),
      new TorchLayer(world, this.buildingFactory, this.torchLights, sight, this.sky),
      new CastleFireLayer(falls, this.torchLights, sight), // after the torches, which start the lights of each frame anew
      new ProductionLabels(world),
      new FarmCrops(world, sight),
      new MillSails(world, sight),
      new PeasantLayer(this.figureView),
      new AnimalLayer(this.figureView),
      new MountainMist(map),
      new BirdFlocks(world, this.sky),
    );
    this.unitLayer = new UnitLayer(this.figureView, falls);
    this.layers.push(this.unitLayer, new ArrowFlights(sight), new HealthBars(this.unitLayer, sight));
    for (const layer of this.layers) this.scene.add(layer.object);
  }

  /**
   * Says that `camera` looks at `focus` from `distance` away: grass grows there, trees show their leaves up close, and only figures in view are drawn.
   * Call before `update` or `finale` whenever the camera may have moved; before the first call every figure is drawn.
   */
  public look(camera: THREE.Camera, focus: { readonly x: number; readonly z: number }, distance: number): void {
    this.figureView.aim(camera, distance);
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.grass?.look(focus.x, focus.z, distance);
    this.trees?.look(distance);
  }

  /**
   * Brings every layer (e.g. buildings, production labels, crops and peasants) in line with `world`, the one last passed
   * to `showWorld`, `tickFraction` of a tick past the last simulation tick. Call once per frame, after ticking.
   */
  public update(world: World, tickFraction: number): void {
    this.falls?.update(world, tickFraction);
    for (const layer of this.layers) layer.update(world, tickFraction);
    this.clearView(world, tickFraction);
  }

  /** Animate only the presentation. Gameplay, combat and production stay frozen. */
  public finale(world: World, seconds: number, keep?: { x: number; z: number }): void {
    if (!this.endClock.running) this.endClock.start();
    this.falls?.linger(Math.min(MAX_END_STEP, this.endClock.getDelta()));
    this.falls?.update(world, 1);
    const won = world.outcome.winners.includes(world.homeSlot);
    // A castle that fell in a war burns on its own, all of it.
    if (keep && !won && !this.falls?.hasFallen(world.homeSlot) && !(world.isWar && world.outcome.phase === 'ended' && world.outcome.winners.length === 0)) {
      if (!this.effects.object.parent) this.scene.add(this.effects.object);
      this.effects.burn(world, keep.x, keep.z, seconds);
    }
    for (const layer of this.layers) {
      if (layer instanceof PeasantLayer || layer instanceof UnitLayer) layer.finaleTime = seconds;
      if (layer instanceof HealthBars || layer instanceof ProductionLabels) {
        layer.object.visible = false;
      } else layer.update(world, 1);
    }
    this.clearView(world, 1);
  }

  /** The soldiers' and raiders' layer of the shown world, which knows where each unit is drawn; null before `showWorld`. */
  public get units(): UnitLayer | null {
    return this.unitLayer;
  }

  /** Removes and frees everything shown. Call when the view is no longer needed. */
  public dispose(): void {
    this.clearWorld();
    this.torchLights.dispose();
  }

  /**
   * Thins the trees that cover a soldier on screen whom the player sees. In real time, not game time: the camera also
   * turns while the game is paused. Call after the layers are updated.
   */
  private clearView(world: World, tickFraction: number): void {
    const { trees, unitLayer: units } = this;
    if (!trees || !units) return;
    const now = performance.now();
    trees.fade.begin();
    for (const unit of world.units()) {
      if (units.isHidden(unit)) continue;
      units.placeOf(world, unit, tickFraction, this.feet);
      if (this.figureView.sees(this.feet, unit.owner)) trees.fade.reveal(this.feet, this.eye);
    }
    trees.fade.ease((now - this.fadedAt) / 1000);
    this.fadedAt = now;
  }

  private clearWorld(): void {
    this.scene.remove(this.effects.object);
    this.effects.clear();
    if (this.terrainChunks) {
      this.scene.remove(this.terrainChunks);
      disposeObject(this.terrainChunks);
    }
    for (const layer of this.layers) {
      this.scene.remove(layer.object);
      layer.dispose();
    }
    this.falls?.dispose();
    this.falls = null;
    this.endClock.stop();
    this.terrainChunks = null;
    this.layers.length = 0;
    this.unitLayer = null;
    this.grass = null;
    this.trees = null;
  }
}
