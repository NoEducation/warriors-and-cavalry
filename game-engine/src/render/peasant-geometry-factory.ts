// Peasant and soldier part shapes in vertex colours, one geometry per part, each with its joint at the origin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { profileGeometry, type FigureProfile } from './figure-profile';
import { type ClothDrape, drapeGeometry } from './cloth-drape';
import type { PartPiece, PartShape } from './figure/part-piece';
import { PEASANT_PART_PIECES, type PeasantPart } from './peasant-parts';

/** `profile` with half the sides and no cloth folds, which too few sides could not show. */
function lighter(profile: FigureProfile): FigureProfile {
  return { ...profile, sides: Math.max(4, Math.ceil(profile.sides / 2)), folds: 0 };
}

/** `drape` cut into half as many strips. */
function plainer(drape: ClothDrape): ClothDrape {
  return { ...drape, strips: Math.ceil(drape.strips / 2) };
}

export class PeasantGeometryFactory {
  /**
   * Builds the geometry of `part` from its pieces: non-indexed with `position`, flat `normal` and `color` attributes,
   * its joint at the origin, facing +z. `light` makes a shape with about half the triangles, for a distant camera.
   * Call once per part per layer; the caller owns and disposes the result.
   */
  public create(part: PeasantPart, light = false): THREE.BufferGeometry {
    return this.merge(PEASANT_PART_PIECES[part], `peasant part ${part}`, light);
  }

  /** Merges `pieces` into one geometry as `create` does; `what` names it in the error when merging fails. */
  public merge(pieces: PartShape, what: string, light = false): THREE.BufferGeometry {
    const parts = pieces.map((piece) => {
      if ('rings' in piece) return profileGeometry(light ? lighter(piece) : piece);
      return 'stations' in piece ? drapeGeometry(light ? plainer(piece) : piece) : this.box(piece);
    });
    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    if (!geometry) throw new Error(`${what} could not be merged`);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  /** One box of a part, its top face scaled by the piece's taper, painted in the piece's colour. */
  private box(piece: PartPiece): THREE.BufferGeometry {
    const height = piece.y1 - piece.y0;
    const box = new THREE.BoxGeometry(piece.w, height, piece.d).toNonIndexed();
    const position = box.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) <= 0) continue;
      position.setX(i, position.getX(i) * piece.taper);
      position.setZ(i, position.getZ(i) * piece.taper);
    }
    box.translate(piece.cx, piece.y0 + height / 2, piece.cz);
    box.deleteAttribute('uv');
    box.computeVertexNormals(); // flat per face: the geometry is non-indexed
    const rgb = new THREE.Color(piece.color);
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) rgb.toArray(colors, i * 3);
    box.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return box;
  }
}
