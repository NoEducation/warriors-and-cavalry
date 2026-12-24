// The Gate: a gatehouse one tile wide, turned to run across the wall it stands in. A round arch through uneven stone, a
// raised portcullis, heavy ironbound doors folded back in the passage, and a boarded fighting gallery under a steep roof.
import type * as THREE from 'three';
import type { BuildingShape } from './building-shape';
import { addJoins, castleFoundation, WALL_SIZES, WALL_STONES, type WallJoins } from './castle-parts';
import type { FaceSpot } from './detail-parts';
import { addGateWorks } from './improvements/castle-works';
import { facetGeometry, faceFrame, jitter } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { addRoundArch, openingHole, rect, slab } from './rough-openings';
import { addBoardGable } from './rough-roof';
import { addHewnBeam } from './rough-timber';
import { prism, type ProfilePoint } from './roof-parts';
import { shadeVariant } from './shade-variant';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** Which way walkers pass through a gate: along z (north–south) or along x (east–west). */
export type GatePassage = 'northSouth' | 'eastWest';

/** Top of the passage's trodden floor, just above the foundation, and the straight pieces of its vault. */
const FLOOR_TOP = 0.03;
const VAULT_PIECES = 8;
const SALT = 0x8c5;
/** The stone body of an east–west gate, its outer faces set back by the stones' reach. */
const BODY: BoxSpec = { x0: WALL_STONES.proud, x1: 1 - WALL_STONES.proud, z0: 0, z1: 1, y0: 0, y1: WALL_SIZES.walkHeight };
/** The boarded gallery on top. */
const GALLERY: BoxSpec = { x0: 0.07, x1: 0.93, z0: 0.07, z1: 0.93, y0: WALL_SIZES.walkHeight, y1: 1.74 };

const ROOF_RISE = 0.56;

export class GateShape implements BuildingShape {
  /**
   * Creates a new Gate model (see `BuildingShape.build`) whose opening runs along `passage`; it fills the tile with no
   * margin, like a Wall, and reaches past it where `joins` says (on its pier sides only), to meet a Tower.
   * From `level` 1 it is bound in iron.
   */
  public build(passage: GatePassage = 'eastWest', joins: WallJoins = {}, level = 0): THREE.Mesh {
    const turned = passage === 'northSouth';
    const shape = new ShapeBuilder().addBox(castleFoundation(0, 0, 1, 1), SHAPE_COLORS.foundation);
    this.addStonework(shape);
    this.addDoors(shape);
    this.addPortcullis(shape);
    this.addGallery(shape);
    if (level > 0) addGateWorks(shape, GALLERY, GALLERY.y1 + ROOF_RISE);
    // The model is built east–west and turned: its north and south sides end up west and east.
    addJoins(shape, turned ? { north: joins.west, south: joins.east } : joins);
    const mesh = shape.build();
    if (turned) mesh.geometry.translate(-0.5, 0, -0.5).rotateY(Math.PI / 2).translate(0.5, 0, 0.5);
    return mesh;
  }

  /** The vaulted body, stones and a dressed arch on both outer faces, and the earth floor. */
  private addStonework(shape: ShapeBuilder): void {
    const { openingWidth, openingHeight, walkHeight } = WALL_SIZES;
    const [radius, spring] = [openingWidth / 2, openingHeight - openingWidth / 2];
    const arc = Array.from({ length: VAULT_PIECES + 1 }, (_, i): ProfilePoint => {
      const angle = (Math.PI * i) / VAULT_PIECES;
      return [0.5 - radius * Math.cos(angle), spring + radius * Math.sin(angle)];
    });
    const profile: ProfilePoint[] = [[0, 0], [0.5 - radius, 0], ...arc, [0.5 + radius, 0], [1, 0], [1, walkHeight], [0, walkHeight]];
    shape.add(prism(BODY.x0, BODY.x1, profile, 0), SHAPE_COLORS.darkStone);
    const arches = (['east', 'west'] as const).map((face): FaceSpot => ({ wall: BODY, face, along: 0.5, bottom: 0, width: openingWidth, height: openingHeight }));
    addMasonry(shape, BODY, { ...WALL_STONES, courseHeight: 0.24, stoneLength: 0.24, salt: SALT, faces: ['east', 'west'], mortar: false, holes: arches.map(openingHole) });
    arches.forEach((at, i) => addRoundArch(shape, at, WALL_STONES.proud - 0.009, SALT + 200 + i * 100, 'open'));
    shape.addBox({ x0: 0, x1: 1, z0: 0.5 - radius, z1: 0.5 + radius, y0: -0.05, y1: FLOOR_TOP }, SHAPE_COLORS.mud);
  }

  /** Two leaves of thick planks under iron straps and studs, folded back flat against the passage walls. */
  private addDoors(shape: ShapeBuilder): void {
    const radius = WALL_SIZES.openingWidth / 2;
    const top = WALL_SIZES.openingHeight - radius;
    for (const [k, face] of (['south', 'north'] as const).entries()) {
      // The passage's low-z wall faces south, its high-z wall north.
      const wall = k === 0 ? { ...BODY, z1: 0.5 - radius } : { ...BODY, z0: 0.5 + radius };
      const frame = faceFrame(wall, face);
      const [a0, a1] = [0.54, 0.92];
      for (let i = 0; i < 4; i++) {
        const [a, b] = [a0 + ((a1 - a0) * i) / 4 + 0.003, a0 + ((a1 - a0) * (i + 1)) / 4 - 0.003];
        shape.add(facetGeometry(slab(frame, rect(a, b, FLOOR_TOP + 0.01, top + jitter(SALT, i + k * 9, 0.02)), 0.04)), shadeVariant(SHAPE_COLORS.door, SALT, i + k * 9, 0.3), SHAPE_COLORS.door);
      }
      for (const y of [0.14, 0.36, 0.58]) {
        shape.add(facetGeometry(slab(frame, rect(a0 + 0.01, a1, y, y + 0.045), 0.052)), SHAPE_COLORS.iron);
        for (const a of [0.6, 0.73, 0.86]) shape.add(facetGeometry(slab(frame, rect(a - 0.012, a + 0.012, y + 0.01, y + 0.034), 0.066)), SHAPE_COLORS.steel);
      }
    }
  }

  /** The raised portcullis: the points of its bars and its bottom rail hang just under the vault. */
  private addPortcullis(shape: ShapeBuilder): void {
    for (const [i, z] of [0.32, 0.41, 0.5, 0.59, 0.68].entries()) {
      const drop = i === 0 || i === 4 ? 0.06 : 0;
      addHewnBeam(shape, [0.5, 0.86 - drop, z], [0.5, 1.02, z], 0.026, SALT + 400 + i, SHAPE_COLORS.iron, SHAPE_COLORS.iron);
    }
    addHewnBeam(shape, [0.5, 0.92, 0.27], [0.5, 0.92, 0.73], 0.032, SALT + 410, SHAPE_COLORS.iron, SHAPE_COLORS.iron);
  }

  /** The gallery: joists over the arch, uneven boards with shooting gaps over a dark hollow, and a steep board roof. */
  private addGallery(shape: ShapeBuilder): void {
    shape.addBox(GALLERY, SHAPE_COLORS.windowDark);
    for (const z of [0.12, 0.37, 0.63, 0.88]) {
      addHewnBeam(shape, [0.01, GALLERY.y0 + 0.02, z], [0.99, GALLERY.y0 + 0.02, z], 0.07, SALT + 500 + Math.round(z * 20));
    }
    (['east', 'west', 'north', 'south'] as const).forEach((face, f) => {
      const frame = faceFrame(GALLERY, face);
      const count = 6;
      const step = (frame.to - frame.from) / count;
      for (let i = 0; i < count; i++) {
        const [a, b] = [frame.from + i * step + 0.004, frame.from + (i + 1) * step - 0.004];
        const top = i % 3 === 1 ? GALLERY.y1 - 0.2 : GALLERY.y1;
        const foot = GALLERY.y0 + 0.02 + jitter(SALT + f, i, 0.02);
        shape.add(facetGeometry(slab(frame, rect(a, b, foot, top), 0.03)), shadeVariant(SHAPE_COLORS.oldWood, SALT + f, i, 0.24));
      }
    });
    addBoardGable(shape, GALLERY, ROOF_RISE, 0.05, SALT + 600);
  }
}
