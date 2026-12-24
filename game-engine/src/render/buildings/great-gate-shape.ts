// The Great gate: a gatehouse over 2 x 2 tiles, turned to run across the wall it stands in. Two people walk abreast
// under its arch; four turrets stand at its corners and a timber hall over the passage.
import * as THREE from 'three';
import { addJoins, castleFoundation, WALL_STONES, type WallJoins } from './castle-parts';
import type { FaceSpot } from './detail-parts';
import type { GatePassage } from './gate-shape';
import { addSpike } from './improvements/castle-works';
import { addBoardWalk, addRoughParapet, addStringCourse } from './rough-battlements';
import { blockFacets, facetGeometry, faceFrame, type Vec3 } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { addLoop, addRoundArch, openingHole, rect, slab } from './rough-openings';
import { addBoardGable } from './rough-roof';
import { addHewnBeam } from './rough-timber';
import { prism, type ProfilePoint } from './roof-parts';
import { shadeVariant } from './shade-variant';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from './shape-parts';

/** Tiles along each side, the opening, and the straight pieces of its vault. */
const SIZE = 2;
const OPENING = { width: 1.26, height: 1.6, floor: 0.03, vaultPieces: 10 } as const;
const SALT = 0xb17;
const PROUD = WALL_STONES.proud;
/** The body the passage runs through (along x), its hall, and how tall the turrets and their roofs are. */
const BODY: BoxSpec = { x0: 0.24, x1: 1.76, z0: PROUD, z1: SIZE - PROUD, y0: 0, y1: 2 };
const HALL: BoxSpec = { x0: 0.6, x1: 1.4, z0: 0.46, z1: 1.54, y0: BODY.y1, y1: 2.42 };
const TURRET = { along: 0.46, across: 0.3, top: 2.5, roof: 0.62, eaves: 0.04 } as const;
/** How far the turrets stand inside the tiles, leaving room for the stone course and eaves round their heads. */
const INSET = 0.065;
/** The ends of the body: where a pair of turrets stands. */
const ENDS = [INSET, SIZE - INSET - TURRET.across] as const;

export class GreatGateShape {
  /**
   * Creates a new Great gate model (see `BuildingShape.build`) whose opening runs along `passage`; it fills its tiles
   * like a Gate and reaches past them where `joins` says (on its pier sides only), to meet a Tower.
   */
  public build(passage: GatePassage = 'eastWest', joins: WallJoins = {}): THREE.Mesh {
    const turned = passage === 'northSouth';
    const shape = new ShapeBuilder().addBox(castleFoundation(0, 0, SIZE, SIZE), C.foundation);
    this.addBody(shape);
    this.addDoors(shape);
    this.addPortcullis(shape);
    this.addTop(shape);
    for (const [i, x0] of [INSET, SIZE - INSET - TURRET.along].entries()) {
      for (const [k, z0] of ENDS.entries()) this.addTurret(shape, x0, z0, SALT + 1000 * (1 + i * 2 + k));
    }
    // The model is built east–west and turned: its north and south sides end up west and east.
    addJoins(shape, turned ? { north: joins.west, south: joins.east } : joins, SIZE);
    const mesh = shape.build();
    if (turned) mesh.geometry.translate(-SIZE / 2, 0, -SIZE / 2).rotateY(Math.PI / 2).translate(SIZE / 2, 0, SIZE / 2);
    return mesh;
  }

  /** The vaulted body with a dressed arch on both faces, a banner over each, and the earth floor. */
  private addBody(shape: ShapeBuilder): void {
    const radius = OPENING.width / 2;
    const [middle, spring] = [SIZE / 2, OPENING.height - radius];
    const arc = Array.from({ length: OPENING.vaultPieces + 1 }, (_, i): ProfilePoint => {
      const angle = (Math.PI * i) / OPENING.vaultPieces;
      return [middle - radius * Math.cos(angle), spring + radius * Math.sin(angle)];
    });
    const { z0, z1, y1 } = BODY;
    shape.add(prism(BODY.x0, BODY.x1, [[z0, 0], [middle - radius, 0], ...arc, [middle + radius, 0], [z1, 0], [z1, y1], [z0, y1]], 0), C.darkStone);
    const arches = (['east', 'west'] as const).map((face): FaceSpot => ({ wall: BODY, face, along: middle, bottom: 0, width: OPENING.width, height: OPENING.height }));
    addMasonry(shape, BODY, { ...WALL_STONES, salt: SALT, mortar: false, holes: arches.map(openingHole) });
    arches.forEach((at, i) => addRoundArch(shape, at, PROUD + 0.012, SALT + 200 + i * 100, 'open'));
    shape.addBox({ x0: 0, x1: SIZE, z0: middle - radius, z1: middle + radius, y0: -0.05, y1: OPENING.floor }, C.mud);
  }

  /** Two tall leaves of ironbound planks, folded back flat against the passage walls. */
  private addDoors(shape: ShapeBuilder): void {
    const radius = OPENING.width / 2;
    const planks = 6;
    for (const [k, face] of (['south', 'north'] as const).entries()) {
      const wall = k === 0 ? { ...BODY, z1: SIZE / 2 - radius } : { ...BODY, z0: SIZE / 2 + radius };
      const frame = faceFrame(wall, face);
      const [a0, a1] = [1.08, 1.66];
      for (let i = 0; i < planks; i++) {
        const [a, b] = [a0 + ((a1 - a0) * i) / planks + 0.003, a0 + ((a1 - a0) * (i + 1)) / planks - 0.003];
        shape.add(facetGeometry(slab(frame, rect(a, b, OPENING.floor + 0.01, OPENING.height - radius), 0.05)), shadeVariant(C.door, SALT, i + k * 9, 0.3), C.door);
      }
      for (const y of [0.16, 0.45, 0.74]) {
        shape.add(facetGeometry(slab(frame, rect(a0 + 0.01, a1, y, y + 0.06), 0.064)), C.iron);
        for (const a of [1.16, 1.29, 1.43, 1.57]) shape.add(facetGeometry(slab(frame, rect(a - 0.015, a + 0.015, y + 0.015, y + 0.045), 0.08)), C.steel);
      }
    }
  }

  /** The raised portcullis under the vault: spiked bars and two rails. */
  private addPortcullis(shape: ShapeBuilder): void {
    const middle = SIZE / 2;
    for (let i = -4; i <= 4; i++) {
      const drop = Math.abs(i) >= 3 ? 0.14 : 0;
      addHewnBeam(shape, [1, 1.3 - drop, middle + i * 0.12], [1, 1.66, middle + i * 0.12], 0.036, SALT + 420 + i, C.iron, C.iron);
    }
    for (const [i, half] of [0.5, 0.38].entries()) addHewnBeam(shape, [1, 1.36 + i * 0.12, middle - half], [1, 1.36 + i * 0.12, middle + half], 0.04, SALT + 440 + i, C.iron, C.iron);
  }

  /** The roof walk with battlements over both mouths, and the boarded hall in its middle. */
  private addTop(shape: ShapeBuilder): void {
    addBoardWalk(shape, BODY, BODY.y1 + 0.02, SALT + 500);
    addRoughParapet(shape, { x0: BODY.x0 - PROUD, x1: BODY.x1 + PROUD, z0: ENDS[0] + TURRET.across, z1: ENDS[1] }, ['east', 'west'], BODY.y1, SALT + 600);
    shape.addBox(HALL, C.windowDark);
    (['east', 'west', 'north', 'south'] as const).forEach((face, f) => {
      const frame = faceFrame(HALL, face);
      const count = Math.round((frame.to - frame.from) / 0.13);
      const step = (frame.to - frame.from) / count;
      for (let i = 0; i < count; i++) {
        const top = i % 3 === 1 ? HALL.y1 - 0.16 : HALL.y1;
        const a = frame.from + i * step;
        shape.add(facetGeometry(slab(frame, rect(a + 0.004, a + step - 0.004, HALL.y0, top), 0.03)), shadeVariant(C.oldWood, SALT + 700 + f, i, 0.24));
      }
    });
    addBoardGable(shape, HALL, 0.5, 0.06, SALT + 800);
  }

  /** A square corner turret from (x0, z0): stone to its crown, an arrow loop on its outer face, and a steep spiked roof. */
  private addTurret(shape: ShapeBuilder, x0: number, z0: number, salt: number): void {
    const wall: BoxSpec = { x0, x1: x0 + TURRET.along, z0, z1: z0 + TURRET.across, y0: 0, y1: TURRET.top };
    const face = x0 < SIZE / 2 ? 'west' : 'east';
    const loop: FaceSpot = { wall, face, along: z0 + TURRET.across / 2, bottom: 1.66, width: 0.06, height: 0.34 };
    addMasonry(shape, wall, { salt, courseHeight: 0.26, stoneLength: 0.3, proud: PROUD * 0.9, holes: [openingHole(loop)] });
    addLoop(shape, loop, PROUD, salt + 200);
    addStringCourse(shape, { ...wall, y0: TURRET.top - 0.1, y1: TURRET.top }, 0.045, salt + 300);
    const e = TURRET.eaves;
    const [cx, cz, tip] = [x0 + TURRET.along / 2, z0 + TURRET.across / 2, TURRET.top + TURRET.roof];
    const eaves: Vec3[] = [[wall.x0 - e, TURRET.top, wall.z0 - e], [wall.x1 + e, TURRET.top, wall.z0 - e], [wall.x1 + e, TURRET.top, wall.z1 + e], [wall.x0 - e, TURRET.top, wall.z1 + e]];
    const peak = eaves.map(([x, , z]): Vec3 => [cx + (x - cx) * 0.06, tip, cz + (z - cz) * 0.06]);
    shape.add(facetGeometry(blockFacets(eaves, peak)), shadeVariant(C.hutRoof, salt, 1, 0.2), C.oldBoard);
    addSpike(shape, cx, tip - 0.02, cz, 0.2);
    // A long banner in the turret's middle, under the loop.
    const cloth = faceFrame(wall, face);
    shape.add(facetGeometry(slab(cloth, rect(loop.along - 0.09, loop.along + 0.09, 0.82, 1.52), 0.049)), C.banner);
    shape.add(facetGeometry(slab(cloth, rect(loop.along - 0.09, loop.along + 0.09, 0.9, 0.95), 0.0495)), C.cropGold);
  }
}
