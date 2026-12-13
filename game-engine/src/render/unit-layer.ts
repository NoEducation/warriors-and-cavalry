// Every soldier and raider of a world, drawn each frame one tick behind the simulation from the peasants' body parts:
// each player slot in its colours (see `playerColors`), rust-red raiders; a Spearman in a helmet with a shield and spear, an Archer in a hood
// with a quiver and a longbow.
import * as THREE from 'three';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { hash2 } from '../sim/rng';
import type { Owner } from '../sim/owner';
import { UnitKind } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { PeasantMeshes, UNIT_PARTS } from './peasant-meshes';
import { PLAYER_COLORS, playerPalette, RAIDER_COLORS, type SoldierPalette } from './player-colors';
import { PeasantPart } from './peasant-parts';
import { type Pose, peasantPose } from './peasant-pose';
import { PeasantRig } from './peasant-rig';
import { PeasantTracks } from './peasant-tracks';
import { targetTile } from './target-tile';
import { CORPSE_CONFIG, type Fallen, UnitCorpses } from './unit-corpses';
import type { WorldLayer } from './world-layer';

/** Tunable values for drawing units; frozen, tune by editing the source. */
export const UNIT_RENDER_CONFIG = Object.freeze({
  initialCapacity: 64,
  /** Ticks after a strike the unit is drawn swinging. */
  strikePoseTicks: 6,
  /** Most a unit is drawn off its tile's centre, so units sharing a tile stand apart. */
  spread: 0.22,
  /** Tunic, helmet, Archer's hood and Spearman's shield colours (sRGB) per player slot and of the raiders. */
  tunic: sides('tunic'),
  helmet: sides('helmet'),
  hood: sides('hood'),
  shield: sides('shield'),
});

/** One colour of every slot's palette and of the raiders'. */
function sides(part: keyof SoldierPalette): { readonly slots: readonly number[]; readonly raiders: number } {
  return Object.freeze({ slots: Object.freeze(PLAYER_COLORS.map((p) => p[part])), raiders: RAIDER_COLORS[part] });
}

const PHASE_SEED = 0x50d1;
const SPREAD_SEED = 0x5bead;
const UP = new THREE.Vector3(0, 1, 0);
const ACROSS = new THREE.Vector3(1, 0, 0);
const ONE = new THREE.Vector3(1, 1, 1);

/** How far unit `id` is drawn off its tile's centre along x (`axis` 0) or z (1), so units on one tile stand apart. */
export function unitSpreadOffset(id: number, axis: 0 | 1): number {
  return (hash2(SPREAD_SEED, id, axis) - 0.5) * 2 * UNIT_RENDER_CONFIG.spread;
}

export class UnitLayer implements WorldLayer {
  /** Add this to the scene; holds one instanced mesh per body part (`unit-<part>`). */
  public readonly object = new THREE.Group();
  private readonly meshes = new PeasantMeshes(this.object, UNIT_RENDER_CONFIG.initialCapacity, 'unit', UNIT_PARTS);
  private readonly tracks = new PeasantTracks((world) => world.units());
  private readonly rig = new PeasantRig();
  private readonly parts = this.rig.createMatrices();
  private readonly pose: Pose = { bob: 0, lean: 0, leftLeg: 0, rightLeg: 0, leftArm: 0, rightArm: 0, tool: 0 };
  private readonly position = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly body = new THREE.Matrix4();
  private readonly tint = new THREE.Color();
  private readonly aim = new THREE.Vector2();
  private readonly corpses = new UnitCorpses();
  private readonly fall = new THREE.Quaternion();

  /**
   * Places every unit of `world` (reading it only) one tick behind the simulation, `tickFraction` of the way between
   * its last two tick positions, posed walking, striking or standing. Call once per frame, after ticking.
   */
  public update(world: World, tickFraction: number): void {
    this.tracks.refresh(world);
    this.corpses.begin();
    let count = 0;
    for (const unit of world.units()) {
      count++;
      const hidden = this.tracks.isHidden(unit.id);
      const heading = this.tracks.place(world, unit, tickFraction, this.position);
      this.corpses.see(unit.id, unit.kind, unit.owner, hidden ? null : this.position, heading);
    }
    this.corpses.end(world.tickCount);
    this.meshes.ensure(count + this.corpses.bodies().length);
    this.meshes.begin();
    const time = (world.tickCount + tickFraction) / TICKS_PER_SECOND;
    for (const body of this.corpses.bodies()) this.drawBody(body, world.tickCount + tickFraction);
    for (const unit of world.units()) this.draw(world, unit, tickFraction, time);
    this.meshes.end();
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
    this.meshes.dispose();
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
    const striking = unit.lastStrikeTick >= 0 && world.tickCount - unit.lastStrikeTick < UNIT_RENDER_CONFIG.strikePoseTicks;
    const aim = striking ? this.aimAt(world, unit) : null;
    if (aim) heading = Math.atan2(aim.x - this.position.x, aim.y - this.position.z);
    const activity = striking ? 'work' : this.tracks.isMoving(unit.id) ? 'walk' : 'idle';
    const strikeTime = striking ? (world.tickCount - unit.lastStrikeTick + tickFraction) / UNIT_RENDER_CONFIG.strikePoseTicks : time;
    peasantPose({ activity, distance: this.tracks.distance(unit.id, tickFraction), time: strikeTime, phase: striking ? 0 : hash2(PHASE_SEED, unit.id, 0) }, this.pose);
    this.position.y += this.pose.bob;
    this.body.compose(this.position, this.turn.setFromAxisAngle(UP, heading), ONE);
    this.pushFigure(unit.kind, unit.owner, striking && unit.lastStrikeWithKnife);
  }

  /** Draws `body` lying on its back where it fell, sunk as far as it has at world time `time` (in ticks). */
  private drawBody(body: Fallen, time: number): void {
    peasantPose({ activity: 'idle', distance: 0, time: 0, phase: 0 }, this.pose);
    this.position.copy(body.position);
    this.position.y += CORPSE_CONFIG.lift - this.corpses.sunk(body, time);
    this.turn.setFromAxisAngle(UP, body.heading).multiply(this.fall.setFromAxisAngle(ACROSS, -Math.PI / 2));
    this.body.compose(this.position, this.turn, ONE);
    this.pushFigure(body.kind, body.owner);
  }

  /** Poses the rig on `this.body` and pushes every part of a unit of `kind` owned by `owner`. */
  private pushFigure(kind: UnitKind, owner: Owner, knife = false): void {
    const palette = playerPalette(owner);
    this.rig.pose(this.body, this.pose, this.parts);
    const m = this.meshes;
    m.push(PeasantPart.Leg, this.parts.leftLeg);
    m.push(PeasantPart.Leg, this.parts.rightLeg);
    m.push(PeasantPart.Arm, this.parts.leftArm);
    m.push(PeasantPart.Arm, this.parts.rightArm);
    m.push(PeasantPart.Torso, this.parts.torso, this.tint.set(palette.tunic));
    m.push(PeasantPart.Head, this.parts.head);
    switch (kind) {
      case UnitKind.Archer:
        m.push(PeasantPart.ArcherHood, this.parts.head, this.tint.set(palette.hood));
        m.push(PeasantPart.Quiver, this.parts.torso);
        m.push(knife ? PeasantPart.Knife : PeasantPart.Bow, this.parts.tool);
        break;
      case UnitKind.Knight:
        m.push(PeasantPart.Plate, this.parts.torso, this.tint.set(palette.tunic));
        m.push(PeasantPart.KnightHelm, this.parts.head);
        m.push(PeasantPart.HeaterShield, this.parts.leftArm, this.tint.set(palette.shield));
        m.push(PeasantPart.Sword, this.parts.tool);
        break;
      case UnitKind.Spearman:
        m.push(PeasantPart.Helmet, this.parts.head, this.tint.set(palette.helmet));
        m.push(PeasantPart.Shield, this.parts.leftArm, this.tint.set(palette.shield));
        m.push(PeasantPart.Spear, this.parts.tool);
        break;
    }
  }

  /** The ground point (x, z as x, y) of what `unit` strikes; null when it is gone. */
  private aimAt(world: World, unit: UnitView): THREE.Vector2 | null {
    const tile = targetTile(world, unit);
    return tile ? this.aim.set(tile.x, tile.y) : null;
  }
}
