// Draws one soldier from its body parts: the body in its owner's colours, its outfit, and a mounted knight's horse.
import * as THREE from 'three';
import type { Owner } from '../sim/owner';
import { isMounted, UnitKind } from '../sim/unit-kind';
import { HORSE_JOINTS } from './figure/horse-parts';
import { HORSE_CONFIG, HorseFigure } from './horse-figure';
import type { PeasantMeshes } from './peasant-meshes';
import { PEASANT_JOINTS, PeasantPart } from './peasant-parts';
import type { Pose } from './peasant-pose';
import { PeasantRig } from './peasant-rig';
import { playerPalette } from './player-colors';
import { outfit } from './soldier-outfits';

/** How much larger a Berserker is than other figures. */
export const BULK = new THREE.Vector3(1.48, 1.28, 1.38);
const ONE = new THREE.Vector3(1, 1, 1);
const ALONG = new THREE.Vector3(0, 0, 1);

/** Which soldier to draw. */
export interface SoldierLook {
  readonly kind: UnitKind;
  readonly level: number;
  readonly owner: Owner;
}

export class SoldierFigure {
  private readonly rig = new PeasantRig();
  private readonly parts = this.rig.createMatrices();
  private readonly tint = new THREE.Color();
  private readonly plume = new THREE.Color();
  private readonly horse: HorseFigure;
  private readonly lift = new THREE.Matrix4();
  private readonly lying = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly roll = new THREE.Quaternion().setFromAxisAngle(ALONG, Math.PI / 2);

  /** Draws into `meshes`, which must hold every soldier part. */
  public constructor(private readonly meshes: PeasantMeshes) {
    this.horse = new HorseFigure(meshes);
  }

  /**
   * Draws a living soldier with its feet (or its horse's) at `body`, which it changes, in `pose`. `knife` puts an
   * archer's bow away for a knife; `distance` (null when standing) and `time` (seconds) move the horse.
   */
  public draw(look: SoldierLook, body: THREE.Matrix4, pose: Pose, knife: boolean, distance: number | null, time: number): void {
    const mounted = isMounted(look.kind);
    if (mounted) {
      this.drawHorse(look.owner, body, distance, time);
      body.multiply(this.lift.makeTranslation(0, HORSE_JOINTS.saddle - PEASANT_JOINTS.hip, 0));
    }
    this.push(look, body, pose, knife, mounted);
  }

  /** Draws a fallen soldier lying at `body`; a mounted knight's horse lies on its side at `at`, facing `heading` (a turn). */
  public drawFallen(look: SoldierLook, body: THREE.Matrix4, pose: Pose, at: THREE.Vector3, heading: THREE.Quaternion): void {
    if (isMounted(look.kind)) {
      this.place.copy(at);
      this.place.y += HORSE_CONFIG.lyingLift;
      this.lying.compose(this.place, this.turn.copy(heading).multiply(this.roll), ONE);
      this.drawHorse(look.owner, this.lying, null, 0);
    }
    this.push(look, body, pose, false, false);
  }

  /** Draws `owner`'s horse in its colours; see `HorseFigure.draw`. */
  private drawHorse(owner: Owner, body: THREE.Matrix4, distance: number | null, time: number): void {
    const { tunic, banner } = playerPalette(owner);
    this.horse.draw(body, distance, time, this.tint.set(tunic), this.plume.set(banner));
  }

  /** Poses the rig on `body` and pushes the body and the outfit; a rider's legs are astride. */
  private push({ kind, level, owner }: SoldierLook, body: THREE.Matrix4, pose: Pose, knife: boolean, riding: boolean): void {
    const palette = playerPalette(owner);
    if (kind === UnitKind.Berserker) body.scale(BULK);
    const { parts, meshes } = this;
    this.rig.pose(body, pose, parts);
    this.tint.set(palette.tunic);
    if (riding) {
      meshes.pushUpperBody(parts, this.tint);
      this.lift.makeTranslation(0, PEASANT_JOINTS.waist, 0).premultiply(body);
      meshes.push(PeasantPart.RiderLegs, this.lift);
    } else meshes.pushBody(parts, this.tint);
    for (const { part, at, tint } of outfit(kind, level)) {
      const shown = knife && at === 'tool' ? PeasantPart.Knife : part;
      meshes.push(shown, parts[at], tint && this.tint.set(palette[tint]));
    }
  }
}
