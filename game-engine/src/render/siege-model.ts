import * as THREE from 'three';
import { UnitKind } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import { ShapeBuilder } from './buildings/shape-builder';
import { SHAPE_COLORS as c } from './buildings/shape-parts';
import { playerPalette } from './player-colors';

export class SiegeModel extends THREE.Group {
  private readonly tool: THREE.Mesh;
  private readonly ram: boolean;

  /** A wheeled timber frame with either a covered log or a pivoting throwing arm. */
  public constructor(unit: UnitView) {
    super();
    this.ram = unit.kind === UnitKind.BatteringRam;
    this.name = this.ram ? 'battering-ram' : 'catapult';
    const frame = new ShapeBuilder();
    const tool = new ShapeBuilder();
    const paint = playerPalette(unit.owner).banner;
    for (const side of [-1, 1]) {
      const x = side * 0.24;
      frame.add(new THREE.BoxGeometry(0.1, 0.12, 0.91).translate(x, 0.21, 0), c.timber);
      for (const z of [-0.31, 0.31]) {
        frame.add(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 10).rotateZ(Math.PI / 2).translate(side * 0.34, 0.16, z), c.logs);
        frame.add(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 8).rotateZ(Math.PI / 2).translate(side * 0.35, 0.16, z), c.steel);
        frame.add(new THREE.BoxGeometry(0.07, 0.55, 0.07).rotateX(this.ram ? 0 : -z * 1.8)
          .translate(x, 0.43, this.ram ? z : z / 2), c.timber);
      }
      if (this.ram) frame.add(new THREE.BoxGeometry(0.46, 0.07, 0.98).rotateZ(-side * 0.5)
        .translate(side * 0.19, 0.75, 0), paint);
    }
    frame.add(new THREE.BoxGeometry(0.62, 0.08, 0.09).translate(0, 0.63, 0), paint);
    if (this.ram) {
      tool.add(new THREE.CylinderGeometry(0.115, 0.115, 1.09, 8).rotateX(Math.PI / 2), c.logs);
      tool.add(new THREE.CylinderGeometry(0.1, 0.15, 0.2, 8).rotateX(Math.PI / 2).translate(0, 0, 0.56), c.steel);
      for (const z of [-0.32, 0.32]) {
        tool.add(new THREE.TorusGeometry(0.12, 0.023, 5, 10).translate(0, 0, z), c.rope);
      }
    } else {
      tool.add(new THREE.BoxGeometry(0.08, 0.84, 0.08).translate(0, 0.22, 0), c.timber);
      tool.add(new THREE.CylinderGeometry(0.16, 0.09, 0.13, 8).translate(0, 0.64, 0), c.darkSteel);
    }
    this.tool = tool.build();
    this.tool.position.y = this.ram ? 0.44 : 0.63;
    this.add(frame.build(), this.tool);
  }

  /** Strike and recover in simulation time. */
  public pose(age: number): void {
    if (this.ram) this.tool.position.z = 0.24 * Math.max(0, 1 - age / 4);
    else this.tool.rotation.x = -1.05 + 1.25 * Math.max(0, 1 - age / 12);
  }
}
