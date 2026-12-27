import * as THREE from 'three';
import { UnitKind } from '../sim/unit-kind';
import { unitStats } from '../sim/unit-levels';
import type { UnitView } from '../sim/unit-view';
import { ShapeBuilder } from './buildings/shape-builder';
import { SHAPE_COLORS as c } from './buildings/shape-parts';
import { playerPalette } from './player-colors';
import { armAngle, CREW_BARS, cupAt, loadingShare, logOffset, SIEGE_MOTION_CONFIG as M, stoneAt, stoneShown, windlassTurn } from './siege-motion';

/** Ox hides of several beasts. */
const HIDES: readonly number[] = [0x6a4a30, 0x4c3524, 0x83603f];
const AXLES: readonly number[] = [-0.31, 0.31];
const UP = new THREE.Vector3(0, 1, 0);

/** What an engine is doing this frame. */
export interface SiegeAction {
  /** Ticks since its last strike, with the frame's fraction; Infinity before the first. */
  readonly age: number;
  /** Ticks from one strike to the next. */
  readonly reloadTicks: number;
  /** True while it stands and strikes at something. */
  readonly working: boolean;
  /** Tiles travelled so far. */
  readonly distance: number;
}

export class SiegeModel extends THREE.Group {
  /** The level it was built for; build a new model when research raises the engine's. */
  public readonly level: number;
  private readonly ram: boolean;
  private readonly tool: THREE.Mesh;
  private readonly axles: readonly THREE.Mesh[];
  private readonly windlasses: THREE.Mesh[] = [];
  private readonly rope: THREE.Mesh | null = null;
  private readonly stone: THREE.Mesh | null = null;
  private readonly cup = new THREE.Vector3();
  private readonly drum = new THREE.Vector3(0, CREW_BARS.catapult[0].y, CREW_BARS.catapult[0].z);

  /** A wheeled timber frame with either a covered log or a pivoting throwing arm, and a bar for each pair of its crew. */
  public constructor(unit: UnitView) {
    super();
    this.ram = unit.kind === UnitKind.BatteringRam;
    this.level = unit.level;
    this.name = this.ram ? 'battering-ram' : 'catapult';
    const paint = playerPalette(unit.owner).banner;
    const bars = (this.ram ? CREW_BARS.ram : CREW_BARS.catapult).slice(0, (unitStats(unit.kind, unit.level).crew ?? 0) / 2);
    this.add(this.frame(paint));
    this.axles = AXLES.map((z) => this.axle(z));
    this.tool = this.ram ? this.log(bars) : this.arm();
    this.tool.position.y = this.ram ? M.logY : M.pivotY;
    this.add(this.tool);
    if (this.ram) return;
    for (const bar of bars) this.windlasses.push(this.windlass(bar));
    this.rope = new ShapeBuilder().add(new THREE.CylinderGeometry(0.014, 0.014, 1, 5).translate(0, 0.5, 0), c.rope).build();
    this.stone = new ShapeBuilder().add(new THREE.IcosahedronGeometry(0.11), c.stone).build();
    this.rope.position.copy(this.drum);
    this.stone.name = 'loaded-stone';
    this.add(this.rope, this.stone);
  }

  /** Moves the parts to where `action` has them. Call once per frame. */
  public pose({ age, reloadTicks, working, distance }: SiegeAction): void {
    for (const axle of this.axles) axle.rotation.x = distance / M.wheelRadius;
    if (this.ram) {
      this.tool.position.z = logOffset(age, reloadTicks, working);
      return;
    }
    const share = loadingShare(age, reloadTicks);
    const angle = armAngle(share);
    this.tool.rotation.x = angle;
    for (const windlass of this.windlasses) windlass.rotation.x = -windlassTurn(share);
    cupAt(angle, this.cup);
    const { rope, stone } = this;
    if (rope) {
      const along = this.cup.sub(this.drum);
      rope.scale.y = along.length();
      rope.quaternion.setFromUnitVectors(UP, along.normalize());
    }
    if (stone) {
      stone.visible = stoneShown(share);
      stoneAt(share, stone.position);
    }
  }

  private frame(paint: number): THREE.Mesh {
    const frame = new ShapeBuilder();
    for (const side of [-1, 1]) {
      const x = side * 0.24;
      frame.add(new THREE.BoxGeometry(0.1, 0.12, 0.91).translate(x, 0.21, 0), c.timber);
      for (const z of AXLES) {
        frame.add(new THREE.BoxGeometry(0.07, 0.55, 0.07).rotateX(this.ram ? 0 : -z * 1.8)
          .translate(x, 0.43, this.ram ? z : z / 2), c.timber);
      }
      if (this.ram) this.roof(frame, side, paint);
      else {
        // Uprights at the back carry the bar the crew winds and pushes.
        const { y, z } = CREW_BARS.catapult[0];
        frame.add(new THREE.BoxGeometry(0.06, 0.32, 0.06).rotateX(-0.35).translate(side * 0.18, y - 0.13, z + 0.05), c.timber);
      }
    }
    frame.add(new THREE.BoxGeometry(0.62, 0.08, 0.09).translate(0, 0.63, 0), paint);
    return frame.build();
  }

  /** One slope of the ram's roof; wet hides lie over it, a little past the eaves, once researched. */
  private roof(frame: ShapeBuilder, side: number, paint: number): void {
    frame.add(new THREE.BoxGeometry(0.46, 0.07, 0.98).rotateZ(-side * 0.5).translate(side * 0.19, 0.75, 0), paint);
    if (this.level < 2) return;
    for (let i = 0; i < 3; i++) {
      const color = HIDES[(i + (side > 0 ? 1 : 0)) % HIDES.length];
      const past = 0.05 * ((i + (side > 0 ? 0 : 1)) % 2);
      frame.add(new THREE.BoxGeometry(0.5 + past, 0.035, 0.37).translate(side * (past / 2 + 0.01), 0.05 + 0.008 * i, 0)
        .rotateZ(-side * 0.5).translate(side * 0.19, 0.75, (i - 1) * 0.34), color);
      frame.add(new THREE.BoxGeometry(0.03, 0.13 + past, 0.33).translate(side * (0.44 + past), 0.58, (i - 1) * 0.34), color);
    }
  }

  /** Two plank wheels on an axle; battens across them show the turning. */
  private axle(z: number): THREE.Mesh {
    const axle = new ShapeBuilder();
    for (const side of [-1, 1]) {
      axle.add(new THREE.CylinderGeometry(M.wheelRadius, M.wheelRadius, 0.09, 12).rotateZ(Math.PI / 2).translate(side * 0.34, 0, 0), c.logs);
      axle.add(new THREE.BoxGeometry(0.03, 0.27, 0.05).translate(side * 0.39, 0, 0), c.timber);
      axle.add(new THREE.BoxGeometry(0.03, 0.05, 0.27).translate(side * 0.388, 0, 0), c.timber);
      axle.add(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 8).rotateZ(Math.PI / 2).translate(side * 0.35, 0, 0), c.steel);
    }
    const mesh = axle.build();
    mesh.position.set(0, M.wheelRadius, z);
    this.add(mesh);
    return mesh;
  }

  /** The iron-headed log, with a bar through it for each pair of the crew. */
  private log(bars: readonly { readonly x: number; readonly z: number }[]): THREE.Mesh {
    const log = new ShapeBuilder();
    log.add(new THREE.CylinderGeometry(0.115, 0.115, 1.25, 8).rotateX(Math.PI / 2).translate(0, 0, -0.08), c.logs);
    log.add(new THREE.CylinderGeometry(0.1, 0.15, 0.2, 8).rotateX(Math.PI / 2).translate(0, 0, 0.56), c.steel);
    for (const z of AXLES) log.add(new THREE.TorusGeometry(0.12, 0.023, 5, 10).translate(0, 0, z), c.rope);
    for (const { x, z } of bars) log.add(crossBar(x + 0.13, z), c.oldWood);
    return log.build();
  }

  private arm(): THREE.Mesh {
    const arm = new ShapeBuilder();
    arm.add(new THREE.BoxGeometry(0.08, 0.84, 0.08).translate(0, 0.22, 0), c.timber);
    // The cup opens forward, so it lies open to the sky when the arm is down.
    arm.add(new THREE.CylinderGeometry(0.16, 0.09, 0.13, 8).rotateX(Math.PI / 2).translate(0, 0.66, 0.05), c.darkSteel);
    return arm.build();
  }

  /** A bar the crew turns to wind the arm down, and pushes against on the march. */
  private windlass({ x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): THREE.Mesh {
    const bar = new ShapeBuilder().add(crossBar(x + 0.13, 0), c.oldWood);
    bar.add(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8).rotateZ(Math.PI / 2), c.rope);
    for (const side of [-1, 1]) {
      bar.add(new THREE.BoxGeometry(0.03, 2 * M.crankRadius + 0.06, 0.03).translate(side * (x + 0.12), 0, 0), c.timber);
    }
    const mesh = bar.build();
    mesh.position.set(0, y, z);
    this.add(mesh);
    return mesh;
  }
}

/** A round bar across the engine at `z`, reaching `half` to each side. */
function crossBar(half: number, z: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.024, 0.024, 2 * half, 6).rotateZ(Math.PI / 2).translate(0, 0, z);
}
