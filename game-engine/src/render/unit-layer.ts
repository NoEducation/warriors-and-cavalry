// Every soldier and raider of a world, drawn each frame one tick behind the simulation from the peasants' body parts:
// each player slot in its colours (see `playerColors`), rust-red raiders; what each kind wears is in `soldier-outfits.ts`.
import * as THREE from 'three';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { hash2 } from '../sim/rng';
import type { CastleFalls } from './castle-fall/castle-falls';
import { FigureShadows } from './figure-shadows';
import { FigureView } from './figure-view';
import { groundAt } from './ground-height-at';
import { crewOf, SiegeCrew } from './siege-crew';
import { SiegeLayer } from './siege-layer';
import { isRanged, isSiege, UnitKind } from '../sim/unit-kind';
import { unitStats } from '../sim/unit-levels';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { PeasantMeshes, UNIT_PARTS } from './peasant-meshes';
import type { SoldierPose } from './loading-pose';
import { peasantPose } from './peasant-pose';
import { PeasantTracks } from './peasant-tracks';
import { BULK, SoldierFigure } from './soldier-figure';
import { soldierPose } from './soldier-pose';
import { strikeTarget } from './strike-position';
import { UNIT_RENDER_CONFIG, unitSpreadOffset } from './unit-render-config';
import { CORPSE_CONFIG, type Fallen, UnitCorpses } from './unit-corpses';
import type { WorldLayer } from './world-layer';

export { UNIT_RENDER_CONFIG, unitSpreadOffset };

const PHASE_SEED = 0x50d1;
const UP = new THREE.Vector3(0, 1, 0);
const ACROSS = new THREE.Vector3(1, 0, 0);
const ONE = new THREE.Vector3(1, 1, 1);

export class UnitLayer implements WorldLayer {
  /** Add this to the scene; holds one instanced mesh per body part (`unit-<part>`). */
  public finaleTime: number | null = null;
  public readonly object = new THREE.Group();
  private readonly siege = new SiegeLayer(this.object);
  private readonly meshes = new PeasantMeshes(this.object, UNIT_RENDER_CONFIG.initialCapacity, 'unit', UNIT_PARTS);
  private readonly shadows = new FigureShadows(this.object, UNIT_RENDER_CONFIG.initialCapacity);
  private readonly tracks = new PeasantTracks((world) => world.units());
  private readonly figure = new SoldierFigure(this.meshes);
  private readonly crew = new SiegeCrew(this.figure, this.shadows);
  private readonly pose: SoldierPose = {
    bob: 0, lean: 0, leftLeg: 0, rightLeg: 0, leftArm: 0, rightArm: 0, tool: 0, shot: 'ready', nocked: 1, string: 1,
  };
  private readonly position = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly body = new THREE.Matrix4();
  private readonly aim = new THREE.Vector3();
  private readonly corpses = new UnitCorpses();
  private readonly fall = new THREE.Quaternion();
  private readonly upright = new THREE.Quaternion();

  /** Draws the figures `view` sees; without one, all of them in full detail. Bodies come down with the castles of `falls`. */
  public constructor(private readonly view = new FigureView(), private readonly falls: CastleFalls | null = null) {}

  /**
   * Places every unit of `world` (reading it only) one tick behind the simulation, `tickFraction` of the way between
   * its last two tick positions, posed walking, striking or standing. Call once per frame, after ticking.
   */
  public update(world: World, tickFraction: number): void {
    this.tracks.refresh(world);
    this.siege.update(world, tickFraction, this.view);
    this.corpses.begin();
    let count = 0;
    for (const unit of world.units()) {
      if (isSiege(unit.kind)) {
        count += crewOf(unit);
        this.crew.see(this.corpses, world.map, unit, this.position, this.standing(world, unit, tickFraction));
        continue;
      }
      count++;
      const hidden = this.tracks.isHidden(unit.id);
      const heading = this.tracks.place(world, unit, tickFraction, this.position);
      this.corpses.see(unit.id, unit.kind, unit.owner, hidden ? null : this.position, heading, unit.level, unit.skills);
    }
    this.corpses.end(world.tickCount);
    this.meshes.ensure(count + this.corpses.bodies().length);
    this.meshes.begin(this.view.detailed);
    this.shadows.begin(count);
    const time = (world.tickCount + tickFraction) / TICKS_PER_SECOND;
    for (const body of this.corpses.bodies()) this.drawBody(world, body, world.tickCount + tickFraction);
    for (const unit of world.units()) this.draw(world, unit, tickFraction, time);
    this.meshes.end();
    this.shadows.end();
  }

  /** Where unit `unit` is drawn this frame (its feet), into `out`; for health bars and selection rings. */
  public placeOf(world: World, unit: UnitView, tickFraction: number, out: THREE.Vector3): THREE.Vector3 {
    this.tracks.place(world, unit, tickFraction, out);
    out.x += unitSpreadOffset(unit.id, 0);
    out.z += unitSpreadOffset(unit.id, 1);
    return out;
  }

  /** Removes the meshes and frees their buffers, the geometries and the material. Call once. */
  public dispose(): void {
    this.siege.dispose();
    this.meshes.dispose();
    this.shadows.dispose();
    this.object.clear();
    this.tracks.clear();
    this.corpses.clear();
  }

  /** True when `unit` is not shown this frame: climbing inside a tower or the keep, or out of the player's sight. */
  public isHidden(unit: UnitView): boolean {
    return this.tracks.isHidden(unit.id) || !this.view.shows(unit.owner, this.position.set(unit.tx + 0.5, 0, unit.ty + 0.5));
  }

  private draw(world: World, unit: UnitView, tickFraction: number, time: number): void {
    if (this.tracks.isHidden(unit.id)) return;
    let heading = this.standing(world, unit, tickFraction);
    const moving = this.tracks.isMoving(unit.id);
    const age = world.tickCount - unit.lastStrikeTick + tickFraction;
    const struck = unit.lastStrikeTick >= 0;
    const striking = !moving && struck && age < UNIT_RENDER_CONFIG.strikePoseTicks;
    // A shooter loads for as long as it must wait to shoot again.
    const loads = struck && unit.cooldown > 0 && isRanged(unit.kind) && !unit.lastStrikeWithKnife;
    const reloadTicks = loads ? world.tickCount - unit.lastStrikeTick + unit.cooldown : 0;
    if (striking && unit.lastStrikeAim) {
      strikeTarget(world, unit.lastStrikeAim, this.aim);
      heading = Math.atan2(this.aim.x - this.position.x, this.aim.z - this.position.z);
      this.tracks.face(unit.id, heading);
    }
    if (isSiege(unit.kind)) return this.drawEngine(world, unit, heading, struck ? age : Infinity, tickFraction, time);
    if (!this.view.sees(this.position, unit.owner)) return;
    const knife = striking && unit.lastStrikeWithKnife;
    const distance = moving ? this.tracks.distance(unit.id, tickFraction) : null;
    soldierPose({
      kind: unit.kind, distance,
      time, phase: hash2(PHASE_SEED, unit.id, 0), strikeAge: striking || loads ? age : null, reloadTicks, knife,
    }, this.pose);
    if (this.finaleTime !== null && unit.owner === world.homeSlot && world.outcome.winners.includes(unit.owner)) {
      this.pose.rightArm = 2.45 + 0.27 * Math.sin(this.finaleTime * 5 + unit.id);
      this.pose.lean = 0;
    }
    this.shadows.push(this.position, UNIT_RENDER_CONFIG.shadowHeight * (unit.kind === UnitKind.Berserker ? BULK.y : 1));
    this.position.y += this.pose.bob;
    this.body.compose(this.position, this.turn.setFromAxisAngle(UP, heading), ONE);
    this.figure.draw(unit, this.body, this.pose, knife, distance, time + unit.id);
  }

  /** Sets `position` to where `unit` is drawn, off its tile's centre, and returns its heading. */
  private standing(world: World, unit: UnitView, tickFraction: number): number {
    const heading = this.tracks.place(world, unit, tickFraction, this.position);
    this.position.x += unitSpreadOffset(unit.id, 0);
    this.position.z += unitSpreadOffset(unit.id, 1);
    return heading;
  }

  /** Draws the siege engine `unit` at `position` with its crew, `age` ticks after its last strike. */
  private drawEngine(world: World, unit: UnitView, heading: number, age: number, tickFraction: number, time: number): void {
    const moving = this.tracks.isMoving(unit.id);
    const { strikeTicks } = unitStats(unit.kind, unit.level);
    const action = { age, reloadTicks: strikeTicks, working: !moving && unit.target !== null, distance: this.tracks.distance(unit.id, tickFraction) };
    this.siege.draw(unit, this.position, heading, action, this.view.shows(unit.owner, this.position));
    if (this.view.sees(this.position, unit.owner)) this.crew.draw(world.map, unit, this.position, heading, action, moving, time);
  }

  /** Draws `body` lying on its back where it fell, sunk as far as it has at world time `time` (in ticks). */
  private drawBody(world: World, body: Fallen, time: number): void {
    if (!this.view.sees(body.position)) return;
    peasantPose({ activity: 'idle', distance: 0, time: 0, phase: 0 }, this.pose);
    this.pose.leftYaw = this.pose.rightYaw = this.pose.grip = 0;
    this.pose.shot = 'ready';
    this.pose.string = 1;
    this.position.copy(body.position);
    // Up on a tower or wall of a castle that burns down, it comes down with it.
    const down = this.falls?.collapsedAt(Math.floor(this.position.x), Math.floor(this.position.z)) ?? 0;
    if (down > 0) this.position.y += (groundAt(world.map, this.position.x, this.position.z) - this.position.y) * down;
    this.position.y += CORPSE_CONFIG.lift - this.corpses.sunk(body, time);
    this.upright.setFromAxisAngle(UP, body.heading);
    this.turn.copy(this.upright).multiply(this.fall.setFromAxisAngle(ACROSS, -Math.PI / 2));
    this.body.compose(this.position, this.turn, ONE);
    this.figure.drawFallen(body, this.body, this.pose, this.position, this.upright);
  }
}
