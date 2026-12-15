import * as THREE from 'three';
import type { BuildingShape } from './building-shape';
import { addRoofTrim, gableRoofGeometry } from './roof-parts';
import { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS as c } from './shape-parts';

export class SiegeWorkshopShape implements BuildingShape {
  /** An open timber shed with a hoist, spare cart wheels and ammunition in the yard. */
  public build(): THREE.Mesh {
    const s = new ShapeBuilder().addFoundation(3, 3);
    const shed = { x0: 0.32, x1: 2.68, z0: 0.32, z1: 1.82, y0: 0, y1: 1.1 };
    s.addCourses({ ...shed, z1: 0.48 }, c.stone, 5, 18);
    for (const x of [0.4, 1.5, 2.6]) {
      s.addBox({ x0: x - 0.08, x1: x + 0.08, z0: 1.65, z1: 1.82, y0: 0, y1: 1.1 }, c.timber);
    }
    s.addBox({ ...shed, y0: 0.95 }, c.darkTimber);
    s.add(gableRoofGeometry(shed, 0.6, 0.12), c.rustOre);
    addRoofTrim(s, shed, 0.6, 0.12);
    s.addBox({ x0: 1.44, x1: 1.56, z0: 1.6, z1: 2.68, y0: 0.93, y1: 1.05 }, c.timber);
    s.addBox({ x0: 1.48, x1: 1.52, z0: 2.48, z1: 2.52, y0: 0.58, y1: 1 }, c.rope);
    s.add(new THREE.TorusGeometry(0.1, 0.035, 5, 10).translate(1.5, 0.51, 2.5), c.darkSteel);
    for (const x of [0.65, 1.13]) {
      s.add(new THREE.TorusGeometry(0.27, 0.055, 5, 12).translate(x, 0.43, 2.03), c.logs);
      for (let i = 0; i < 4; i++) {
        s.add(new THREE.BoxGeometry(0.54, 0.04, 0.05).rotateZ(i * Math.PI / 4).translate(x, 0.43, 2.03), c.timber);
      }
    }
    for (const [x, y, z] of [[2, 0.3, 2.2], [2.4, 0.3, 2.2], [2.2, 0.3, 2.55], [2.2, 0.61, 2.32]]) {
      s.add(new THREE.IcosahedronGeometry(0.22).translate(x, y, z), c.stone);
    }
    return s.build();
  }
}
