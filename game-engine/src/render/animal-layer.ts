// Every deer and wolf of a world, drawn each frame one tick behind the simulation as posed body parts.
import * as THREE from 'three';
import { AnimalKind } from '../sim/animal-kind';
import type { AnimalView } from '../sim/animal-view';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { hash2 } from '../sim/rng';
import type { World } from '../sim/world';
import { type AnimalJoints, AnimalPart, DEER_JOINTS, WOLF_JOINTS } from './animal-parts';
import { AnimalMeshes } from './animal-meshes';
import { ANIMAL_POSE_CONFIG, animalPose } from './animal-pose';
import { FigureShadows } from './figure-shadows';
import { FigureView } from './figure-view';
import { PeasantTracks } from './peasant-tracks';
import type { WorldLayer } from './world-layer';

/** Tunable values for drawing animals; frozen, tune by editing the source. */
export const ANIMAL_RENDER_CONFIG = Object.freeze({
  /** Animals the meshes have room for at first; the room doubles whenever more are needed. */
  initialCapacity: 64,
  /** Share of deer that carry antlers (leaders always do). */
  antlerShare: 0.4,
  /**
   * How a wolf sits: body tilt back about the hind hips and how far the body sinks, so that the straight front legs still
   * reach the ground; how far the thighs fold forward and the hocks back under them; how far the tail lifts off the ground.
   */
  sitPitch: 0.52,
  sitDrop: 0.15,
  sitFold: 1.18,
  sitHock: 1.75,
  sitTail: 1.15,
  /** How tall each animal is to its shadow. */
  deerShadow: 0.8,
  wolfShadow: 0.6,
  /** Hind legs always stand a little bent at the hock. */
  hockBend: 0.2,
});

const ANTLER_SEED = 0xa27;
const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);

export class AnimalLayer implements WorldLayer {
  /** Add this to the scene; holds one instanced mesh per body part. */
  public readonly object = new THREE.Group();
  private readonly meshes = new AnimalMeshes(this.object, ANIMAL_RENDER_CONFIG.initialCapacity);
  private readonly shadows = new FigureShadows(this.object, ANIMAL_RENDER_CONFIG.initialCapacity);
  private readonly tracks = new PeasantTracks((world) => world.animals());
  private readonly position = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly base = new THREE.Matrix4();
  private readonly frame = new THREE.Matrix4();
  private readonly part = new THREE.Matrix4();
  private readonly step = new THREE.Matrix4();
  private readonly spin = new THREE.Matrix4();

  /** Draws the figures `view` sees; without one, all of them in full detail. */
  public constructor(private readonly view = new FigureView()) {}

  /**
   * Places every animal of `world` (reading it only) one tick behind the simulation, `tickFraction` of the way from
   * where it stood at the previous tick to where it stands at the last one: walking, grazing or sitting. Call once
   * per frame, after ticking. Allocates only when the animals outgrow the meshes or new ones arrive.
   */
  public update(world: World, tickFraction: number): void {
    this.tracks.refresh(world);
    let count = 0;
    for (const _ of world.animals()) count++;
    this.meshes.ensure(count);
    this.meshes.begin(this.view.detailed);
    this.shadows.begin(count);
    const time = (world.tickCount + tickFraction) / TICKS_PER_SECOND;
    for (const animal of world.animals()) this.draw(world, animal, tickFraction, time);
    this.meshes.end();
    this.shadows.end();
  }

  /** Removes the meshes and frees their buffers, the geometries and the material. Call once. */
  public dispose(): void {
    this.meshes.dispose();
    this.shadows.dispose();
    this.object.clear();
    this.tracks.clear();
  }

  private draw(world: World, animal: AnimalView, tickFraction: number, time: number): void {
    const heading = this.tracks.place(world, animal, tickFraction, this.position);
    if (!this.view.sees(this.position)) return;
    const pose = animalPose(
      animal.kind,
      this.tracks.isMoving(animal.id),
      this.tracks.distance(animal.id, tickFraction),
      time,
      animal.id,
    );
    this.base.compose(this.position, this.turn.setFromAxisAngle(UP, heading), ONE);
    const c = ANIMAL_RENDER_CONFIG;
    const deer = animal.kind === AnimalKind.Deer;
    const joints = deer ? DEER_JOINTS : WOLF_JOINTS;
    this.shadows.push(this.position, deer ? c.deerShadow : c.wolfShadow);
    // A sitting wolf tilts back about its hind hips and sinks; its front legs stay upright, its hind legs fold forward.
    const pitch = -c.sitPitch * pose.sit;
    this.frame.copy(this.base);
    if (pose.sit > 0) {
      const pivotY = joints.hipY;
      const pivotZ = joints.hindZ;
      this.frame.multiply(this.step.makeTranslation(0, pivotY - c.sitDrop * pose.sit, pivotZ));
      this.frame.multiply(this.spin.makeRotationX(pitch));
      this.frame.multiply(this.step.makeTranslation(0, -pivotY, -pivotZ));
    }
    const m = this.meshes;
    m.push(deer ? AnimalPart.DeerBody : AnimalPart.WolfBody, this.frame);
    const swing = pose.legSwing;
    const fold = c.sitFold * pose.sit;
    const [front, hind] = [joints.frontZ, joints.hindZ];
    const hock = c.sitHock * pose.sit;
    this.legAt(deer, joints, joints.hipSide, front, swing - pitch, pose.kneeB);
    this.legAt(deer, joints, -joints.hipSide, front, -swing - pitch, pose.kneeA);
    this.legAt(deer, joints, joints.hipSide, hind, -swing - fold, pose.kneeA + hock);
    this.legAt(deer, joints, -joints.hipSide, hind, swing - fold, pose.kneeB + hock);
    this.joint(joints.tail, c.sitTail * pose.sit);
    m.push(deer ? AnimalPart.DeerTail : AnimalPart.WolfTail, this.part);
    // A sitting wolf still looks ahead, not up.
    this.joint(joints.neck, pose.headDip - pitch);
    if (joints.poll) {
      m.push(AnimalPart.DeerNeck, this.part);
      this.part.multiply(this.step.makeTranslation(...joints.poll));
      this.part.multiply(this.spin.makeRotationX(-ANIMAL_POSE_CONFIG.grazeLift * pose.headDip));
    }
    m.push(deer ? AnimalPart.DeerHead : AnimalPart.WolfHead, this.part);
    if (deer && this.hasAntlers(animal)) m.push(AnimalPart.Antlers, this.part);
  }

  /** Sets `part` to the body frame moved to `at` and turned `angle` about x (positive tips the front down). */
  private joint(at: readonly [number, number, number], angle: number): void {
    this.part.copy(this.frame).multiply(this.step.makeTranslation(at[0], at[1], at[2]));
    this.part.multiply(this.spin.makeRotationX(angle));
  }

  /** Draws a deer's or a wolf's leg at (x, z), swung by `angle` and bent at the knee by `knee` (a hock by a little always). */
  private legAt(deer: boolean, joints: AnimalJoints, x: number, z: number, angle: number, knee: number): void {
    const hock = z < 0 ? ANIMAL_RENDER_CONFIG.hockBend : 0;
    this.joint([x, joints.hipY, z], angle - hock);
    this.meshes.push(deer ? AnimalPart.DeerLeg : AnimalPart.WolfLeg, this.part);
    this.part.multiply(this.step.makeTranslation(0, joints.kneeY, 0)).multiply(this.spin.makeRotationX(knee + 2 * hock));
    this.meshes.push(deer ? AnimalPart.DeerShin : AnimalPart.WolfShin, this.part);
  }

  private hasAntlers(animal: AnimalView): boolean {
    return animal.groupId === animal.id || hash2(ANTLER_SEED, animal.id, 0) < ANIMAL_RENDER_CONFIG.antlerShare;
  }
}
