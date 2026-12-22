// Every soldier and raider of a world, drawn each frame one tick behind the simulation from the peasants' body parts:
// each player slot in its colours (see `playerColors`), rust-red raiders; a Spearman in a kettle hat and jerkin with a shield and spear, an Archer in a hood
// with a quiver and a longbow.
import * as THREE from 'three';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { hash2 } from '../sim/rng';
import type { Owner } from '../sim/owner';
import { FigureShadows } from './figure-shadows';
import { FigureView } from './figure-view';
import { SiegeLayer } from './siege-layer';
import { isSiege, UnitKind } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { PeasantMeshes, UNIT_PARTS } from './peasant-meshes';
import { playerPalette } from './player-colors';
import { PeasantPart } from './peasant-parts';
import { type Pose, peasantPose } from './peasant-pose';
import { PeasantRig } from './peasant-rig';
import { PeasantTracks } from './peasant-tracks';
import { soldierPose } from './soldier-pose';
import { strikeTarget } from './strike-position';
import { UNIT_RENDER_CONFIG, unitSpreadOffset } from './unit-render-config';
import { CORPSE_CONFIG, type Fallen, UnitCorpses } from './unit-corpses';
import type { WorldLayer } from './world-layer';

export { UNIT_RENDER_CONFIG, unitSpreadOffset };

const PHASE_SEED = 0x50d1;
const UP = new THREE.Vector3(0, 1, 0);
const ACROSS = new THREE.Vector3(1, 0, 0);
const BULK = new THREE.Vector3(1.48, 1.28, 1.38);
const ONE = new THREE.Vector3(1, 1, 1);

export class UnitLayer implements WorldLayer {
  /** Add this to the scene; holds one instanced mesh per body part (`unit-<part>`). */
  public finaleTime: number | null = null;
  public readonly object = new THREE.Group();
  private readonly siege = new SiegeLayer(this.object);
  private readonly meshes = new PeasantMeshes(this.object, UNIT_RENDER_CONFIG.initialCapacity, 'unit', UNIT_PARTS);
  private readonly shadows = new FigureShadows(this.object, UNIT_RENDER_CONFIG.initialCapacity);
  private readonly tracks = new PeasantTracks((world) => world.units());
  private readonly rig = new PeasantRig();
  private readonly parts = this.rig.createMatrices();
  private readonly pose: Pose = { bob: 0, lean: 0, leftLeg: 0, rightLeg: 0, leftArm: 0, rightArm: 0, tool: 0 };
  private readonly position = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly body = new THREE.Matrix4();
  private readonly tint = new THREE.Color();
  private readonly aim = new THREE.Vector3();
  private readonly corpses = new UnitCorpses();
  private readonly fall = new THREE.Quaternion();

  /** Draws the figures `view` sees; without one, all of them in full detail. */
  public constructor(private readonly view = new FigureView()) {}

  /**
   * Places every unit of `world` (reading it only) one tick behind the simulation, `tickFraction` of the way between
   * its last two tick positions, posed walking, striking or standing. Call once per frame, after ticking.
   */
  public update(world: World, tickFraction: number): void {
    this.tracks.refresh(world);
    this.siege.update(world, tickFraction);
    this.corpses.begin();
    let count = 0;
    for (const unit of world.units()) {
      if (isSiege(unit.kind)) continue;
      count++;
      const hidden = this.tracks.isHidden(unit.id);
      const heading = this.tracks.place(world, unit, tickFraction, this.position);
      this.corpses.see(unit.id, unit.kind, unit.owner, hidden ? null : this.position, heading);
    }
    this.corpses.end(world.tickCount);
    this.meshes.ensure(count + this.corpses.bodies().length);
    this.meshes.begin(this.view.detailed);
    this.shadows.begin(count);
    const time = (world.tickCount + tickFraction) / TICKS_PER_SECOND;
    for (const body of this.corpses.bodies()) this.drawBody(body, world.tickCount + tickFraction);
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

  /** True when unit `id` is out of sight this frame (climbing inside a tower or the keep). */
  public isHidden(id: number): boolean {
    return this.tracks.isHidden(id);
  }

  private draw(world: World, unit: UnitView, tickFraction: number, time: number): void {
    if (this.tracks.isHidden(unit.id)) return;
    let heading = this.tracks.place(world, unit, tickFraction, this.position);
    this.position.x += unitSpreadOffset(unit.id, 0);
    this.position.z += unitSpreadOffset(unit.id, 1);
    const moving = this.tracks.isMoving(unit.id);
    const age = world.tickCount - unit.lastStrikeTick + tickFraction;
    const striking = !moving && unit.lastStrikeTick >= 0 && age < UNIT_RENDER_CONFIG.strikePoseTicks;
    if (striking && unit.lastStrikeAim) {
      strikeTarget(world, unit.lastStrikeAim, this.aim);
      heading = Math.atan2(this.aim.x - this.position.x, this.aim.z - this.position.z);
      this.tracks.face(unit.id, heading);
    }
    if (isSiege(unit.kind)) return this.siege.draw(unit, this.position, heading, age);
    if (!this.view.sees(this.position)) return;
    const knife = striking && unit.lastStrikeWithKnife;
    soldierPose({
      kind: unit.kind, distance: moving ? this.tracks.distance(unit.id, tickFraction) : null,
      time, phase: hash2(PHASE_SEED, unit.id, 0), strikeAge: striking ? age : null, knife,
    }, this.pose);
    if (this.finaleTime !== null && unit.owner === world.homeSlot && world.outcome.winner === unit.owner) {
      this.pose.rightArm = 2.45 + 0.27 * Math.sin(this.finaleTime * 5 + unit.id);
      this.pose.lean = 0;
    }
    this.shadows.push(this.position, UNIT_RENDER_CONFIG.shadowHeight * (unit.kind === UnitKind.Berserker ? BULK.y : 1));
    this.position.y += this.pose.bob;
    this.body.compose(this.position, this.turn.setFromAxisAngle(UP, heading), ONE);
    this.pushFigure(unit.kind, unit.owner, knife);
  }

  /** Draws `body` lying on its back where it fell, sunk as far as it has at world time `time` (in ticks). */
  private drawBody(body: Fallen, time: number): void {
    if (!this.view.sees(body.position)) return;
    peasantPose({ activity: 'idle', distance: 0, time: 0, phase: 0 }, this.pose);
    this.pose.leftYaw = this.pose.rightYaw = 0;
    this.position.copy(body.position);
    this.position.y += CORPSE_CONFIG.lift - this.corpses.sunk(body, time);
    this.turn.setFromAxisAngle(UP, body.heading).multiply(this.fall.setFromAxisAngle(ACROSS, -Math.PI / 2));
    this.body.compose(this.position, this.turn, ONE);
    this.pushFigure(body.kind, body.owner);
  }

  /** Poses the rig on `this.body` and pushes every part of a unit of `kind` owned by `owner`. */
  private pushFigure(kind: UnitKind, owner: Owner, knife = false): void {
    const palette = playerPalette(owner);
    if (kind === UnitKind.Berserker) this.body.scale(BULK);
    this.rig.pose(this.body, this.pose, this.parts);
    const m = this.meshes;
    m.pushBody(this.parts, this.tint.set(palette.tunic));
    switch (kind) {
      case UnitKind.Archer:
        m.push(PeasantPart.ArcherHood, this.parts.head, this.tint.set(palette.hood));
        m.push(PeasantPart.Quiver, this.parts.torso);
        m.push(knife ? PeasantPart.Knife : PeasantPart.Bow, this.parts.tool);
        break;
      case UnitKind.Berserker:
        m.push(PeasantPart.Mane, this.parts.head);
        m.push(PeasantPart.Mantle, this.parts.torso);
        m.push(PeasantPart.WarAxe, this.parts.tool);
        break;
      case UnitKind.Knight:
        m.push(PeasantPart.Plate, this.parts.torso);
        m.push(PeasantPart.KnightHelm, this.parts.head);
        m.push(PeasantPart.HeaterShield, this.parts.leftForearm, this.tint.set(palette.shield));
        m.push(PeasantPart.Sword, this.parts.tool);
        break;
      case UnitKind.Spearman:
        m.push(PeasantPart.Helmet, this.parts.head, this.tint.set(palette.helmet));
        m.push(PeasantPart.Jerkin, this.parts.torso);
        m.push(PeasantPart.Shield, this.parts.leftForearm, this.tint.set(palette.shield));
        m.push(PeasantPart.Spear, this.parts.tool);
        break;
    }
  }

}
