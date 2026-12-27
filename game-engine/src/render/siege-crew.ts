// The people who work a siege engine: they push it on the march, wind and load a catapult and swing a ram.
import * as THREE from 'three';
import { NO_SKILLS } from '../sim/army-skills';
import type { GameMap } from '../sim/game-map';
import { UnitKind } from '../sim/unit-kind';
import { unitStats } from '../sim/unit-levels';
import type { UnitView } from '../sim/unit-view';
import { type ArmPoint, ease, reach } from './arm-reach';
import type { FigureShadows } from './figure-shadows';
import { groundAt } from './ground-height-at';
import type { SoldierPose } from './loading-pose';
import { peasantPose } from './peasant-pose';
import { PEASANT_JOINTS } from './peasant-parts';
import type { SoldierFigure } from './soldier-figure';
import type { SiegeAction } from './siege-model';
import { CREW_BARS, type EnginePoint, loadingShare, logOffset, SIEGE_MOTION_CONFIG as M, stoneAt, windlassTurn } from './siege-motion';
import type { UnitCorpses } from './unit-corpses';
import { UNIT_RENDER_CONFIG } from './unit-render-config';

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);
/** Tuning, in tiles and radians: how far behind its bar a person stands, their hands on it, and how they lean. Frozen. */
const CREW_CONFIG = Object.freeze({ behind: 0.25, grip: 0.09, pushLean: 17 * DEG, restLean: 5 * DEG, swingLean: 40 * DEG, bendLean: 58 * DEG });
/** Most people an engine has; keeps the ids of their bodies apart. */
const MOST = 8;

/** How many people work `unit`; 0 for a soldier. */
export function crewOf(unit: UnitView): number {
  return unitStats(unit.kind, unit.level).crew ?? 0;
}

export class SiegeCrew {
  private readonly pose: SoldierPose = {
    bob: 0, lean: 0, leftLeg: 0, rightLeg: 0, leftArm: 0, rightArm: 0, tool: 0, shot: 'ready', nocked: 1, string: 1,
  };
  private readonly feet = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly body = new THREE.Matrix4();
  private readonly hold: EnginePoint = { x: 0, y: 0, z: 0 };
  private readonly hand: ArmPoint = { x: 0, y: 0, z: 0 };

  /** Draws people with `figure` and their shadows into `shadows`. */
  public constructor(private readonly figure: SoldierFigure, private readonly shadows: FigureShadows) {}

  /** Tells `corpses` where each of `unit`'s crew stands round the engine at `at`, so they fall there with it. */
  public see(corpses: UnitCorpses, map: GameMap, unit: UnitView, at: THREE.Vector3, heading: number): void {
    for (let i = 0; i < crewOf(unit); i++) {
      this.stand(map, unit, i, at, heading);
      corpses.see(-(unit.id * MOST + i), unit.kind, unit.owner, this.feet, heading, unit.level);
    }
  }

  /** Draws `unit`'s crew round the engine at `at`, doing `action`, walking when `moving`. `time` is in seconds. */
  public draw(map: GameMap, unit: UnitView, at: THREE.Vector3, heading: number, action: SiegeAction, moving: boolean, time: number): void {
    const { kind, owner, level } = unit;
    const look = { kind, owner, level, skills: NO_SKILLS };
    for (let i = 0; i < crewOf(unit); i++) {
      const station = this.stand(map, unit, i, at, heading);
      const { pose } = this;
      peasantPose({ activity: moving ? 'walk' : 'idle', distance: action.distance, time, phase: i * 0.37 }, pose);
      pose.lean = moving ? CREW_CONFIG.pushLean : CREW_CONFIG.restLean;
      pose.leftYaw = pose.rightYaw = 0;
      const turn = kind === UnitKind.Catapult ? this.serve(i, station, at.y, action, moving) : this.swing(i, station, at.y, action);
      this.shadows.push(this.feet, UNIT_RENDER_CONFIG.shadowHeight);
      this.feet.y += pose.bob;
      this.body.compose(this.feet, this.turn.setFromAxisAngle(UP, heading + turn), ONE);
      this.figure.draw(look, this.body, pose, false, null, time);
    }
  }

  /** Sets `feet` to where person `index` of `unit`'s crew stands; returns the same place in engine space. */
  private stand(map: GameMap, unit: UnitView, index: number, at: THREE.Vector3, heading: number): EnginePoint {
    const bar = (unit.kind === UnitKind.Catapult ? CREW_BARS.catapult : CREW_BARS.ram)[index >> 1];
    const x = index % 2 === 0 ? bar.x : -bar.x;
    const z = bar.z - CREW_CONFIG.behind;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    this.feet.set(at.x + x * cos + z * sin, 0, at.z - x * sin + z * cos);
    this.feet.y = groundAt(map, this.feet.x, this.feet.z);
    return { x, y: bar.y, z: bar.z };
  }

  /** Poses person `index` at a ram: both hands on the log's bar, the body going with each blow. Returns their turn. */
  private swing(index: number, bar: EnginePoint, engineY: number, { age, reloadTicks, working }: SiegeAction): number {
    const offset = logOffset(age, reloadTicks, working);
    this.pose.lean += CREW_CONFIG.swingLean * offset;
    this.pose.leftLeg += 0.6 * offset + (working ? 0.2 : 0);
    this.pose.rightLeg -= 0.6 * offset + (working ? 0.2 : 0);
    this.grip(bar, 0, engineY, bar.y, bar.z + offset);
    return 0;
  }

  /** Poses person `index` at a catapult: winding the arm down after a shot, the first then laying the next stone. Returns their turn. */
  private serve(index: number, bar: EnginePoint, engineY: number, { age, reloadTicks }: SiegeAction, moving: boolean): number {
    const share = loadingShare(age, reloadTicks);
    if (moving || share === 1) {
      this.grip(bar, 0, engineY, bar.y, bar.z);
      return 0;
    }
    if (index === 0 && share > M.windTo) return this.load(bar, engineY, share);
    const crank = windlassTurn(share);
    const winding = share > M.windFrom && share < M.windTo;
    if (winding) this.pose.lean += (6 + 7 * Math.cos(crank)) * DEG;
    this.grip(bar, 0, engineY, bar.y + M.crankRadius * Math.sin(crank), bar.z + (winding ? M.crankRadius * Math.cos(crank) : 0));
    return 0;
  }

  /** Bends for the next stone, lifts it and lays it in the cup, turning with it; returns the turn. */
  private load(bar: EnginePoint, engineY: number, share: number): number {
    const down = ease(share, M.windTo, M.stoneTaken) * (1 - ease(share, M.stoneTaken, M.stoneLaid));
    const busy = ease(share, M.windTo, M.stoneTaken) * (1 - ease(share, M.stoneLaid, 1));
    const stone = stoneAt(share, this.hold);
    const { x, y, z } = stone;
    const turn = Math.atan2(x - bar.x, z - (bar.z - CREW_CONFIG.behind)) * busy;
    const { pose } = this;
    pose.lean += CREW_CONFIG.bendLean * down;
    pose.bob -= 0.07 * down;
    pose.leftLeg += 0.75 * down;
    pose.rightLeg += 0.45 * down;
    pose.leftKnee = (pose.leftKnee ?? 0) + 1.15 * down;
    pose.rightKnee = (pose.rightKnee ?? 0) + 1.05 * down;
    this.grip(bar, turn, engineY, bar.y, bar.z);
    this.reachTo('left', bar, turn, x, engineY + y, z, 0.07, busy);
    this.reachTo('right', bar, turn, x, engineY + y, z, -0.07, busy);
    return turn;
  }

  /** Puts both hands on the bar in front of a person turned by `turn`, now at height `y` and at `z`. */
  private grip(bar: EnginePoint, turn: number, engineY: number, y: number, z: number): void {
    this.reachTo('left', bar, turn, bar.x + CREW_CONFIG.grip, engineY + y, z, 0, 1);
    this.reachTo('right', bar, turn, bar.x - CREW_CONFIG.grip, engineY + y, z, 0, 1);
  }

  /** Moves a hand by `weight` toward engine point (x, z) at world height `y`, `aside` to the person's own left of it. */
  private reachTo(side: 'left' | 'right', bar: EnginePoint, turn: number, x: number, y: number, z: number, aside: number, weight: number): void {
    const { pose, hand } = this;
    const dx = x - bar.x;
    const dz = z - (bar.z - CREW_CONFIG.behind);
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const ahead = dx * sin + dz * cos;
    const up = y - this.feet.y - pose.bob - PEASANT_JOINTS.waist;
    hand.x = dx * cos - dz * sin + aside;
    hand.y = up * Math.cos(pose.lean) + ahead * Math.sin(pose.lean);
    hand.z = ahead * Math.cos(pose.lean) - up * Math.sin(pose.lean);
    reach(side, hand, weight, pose);
  }
}
