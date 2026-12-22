// Roofs for the building shapes: gable, lean-to and pyramid geometries, and a layered thatch roof with a ridge cap.
import * as THREE from 'three';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';
import { shadeVariant } from './shade-variant';

/** Thatch layering: share of the rise where the upper layer starts, its lift off the lower one, and the ridge cap. */
const THATCH = { upperFrom: 0.45, lift: 0.06, capHalfWidth: 0.07, capHeight: 0.07, darken: 0.12, salt: 0x7c3 } as const;

/** A (z, y) point of a roof profile. */
export type ProfilePoint = readonly [number, number];

/** A new prism along x from `x0` to `x1` whose cross-section is the (z, y) `profile`, lifted to base height `y`. */
export function prism(x0: number, x1: number, profile: readonly ProfilePoint[], y: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Shape x becomes -z after the turn below, so it is negated here to keep +z as +z.
  profile.forEach(([z, py], i) => (i === 0 ? shape.moveTo(-z, py) : shape.lineTo(-z, py)));
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false });
  geometry.rotateY(Math.PI / 2); // shape x -> -z, extrusion z -> x
  return geometry.translate(x0, y, 0);
}

/**
 * A new gable roof geometry resting on top of the wall box `spec` (at y1), ridge along x, rising by `rise`; it
 * overhangs the walls by `overhang` on every side.
 */
export function gableRoofGeometry(spec: BoxSpec, rise: number, overhang: number): THREE.BufferGeometry {
  const half = (spec.z1 - spec.z0) / 2 + overhang;
  const zc = (spec.z0 + spec.z1) / 2;
  const profile: ProfilePoint[] = [[zc - half, 0], [zc + half, 0], [zc, rise]];
  return prism(spec.x0 - overhang, spec.x1 + overhang, profile, spec.y1);
}

/** A new lean-to roof geometry on top of `spec`: high (by `rise`) at the low-z edge, sloping down to the high-z edge. */
export function leanToRoofGeometry(spec: BoxSpec, rise: number, overhang: number): THREE.BufferGeometry {
  const [z0, z1] = [spec.z0 - overhang, spec.z1 + overhang];
  return prism(spec.x0 - overhang, spec.x1 + overhang, [[z0, 0], [z1, 0], [z0, rise]], spec.y1);
}

/** A new four-sided pyramid roof geometry on top of `spec`, rising by `rise` and overhanging by `overhang`. */
export function pyramidRoofGeometry(spec: BoxSpec, rise: number, overhang: number): THREE.BufferGeometry {
  const roof = new THREE.ConeGeometry(Math.SQRT1_2, rise, 4);
  roof.rotateY(Math.PI / 4); // edges parallel to the walls, base side 1
  roof.scale(spec.x1 - spec.x0 + 2 * overhang, 1, spec.z1 - spec.z0 + 2 * overhang);
  return roof.translate((spec.x0 + spec.x1) / 2, spec.y1 + rise / 2, (spec.z0 + spec.z1) / 2);
}

/** Fascia boards along the eaves and sloping bargeboards framing both gable ends. */
export function addRoofTrim(shape: ShapeBuilder, wall: BoxSpec, rise: number, overhang: number): void {
  const x0 = wall.x0 - overhang;
  const x1 = wall.x1 + overhang;
  const centre = (wall.z0 + wall.z1) / 2;
  // Inset the sloping boards so their rotated corners stay inside the roof overhang.
  const half = (wall.z1 - wall.z0) / 2 + overhang - 0.04;
  const y = wall.y1;
  for (const sign of [-1, 1]) {
    const z = centre + sign * half;
    shape.addBox({ x0, x1, z0: z - 0.04, z1: z + 0.04, y0: y, y1: y + 0.055 }, SHAPE_COLORS.darkTimber);
    for (const x of [x0, x1]) {
      const beam = new THREE.BoxGeometry(0.065, 0.073, Math.hypot(half, rise - 0.04));
      beam.rotateX(sign * Math.atan2(rise - 0.04, half)).translate(x, y + rise / 2 + 0.02, (centre + z) / 2);
      shape.add(beam, SHAPE_COLORS.timber);
    }
  }
}

/**
 * Adds a thatch gable roof over `spec`: a full lower layer in `color`, a smaller upper layer a shade darker standing
 * just proud of it, and a ridge cap along the top.
 */
export function addThatchRoof(shape: ShapeBuilder, spec: BoxSpec, rise: number, overhang: number, color: number): void {
  shape.add(gableRoofGeometry(spec, rise, overhang), color);
  addRoofTrim(shape, spec, rise, overhang);
  const t = THATCH.upperFrom;
  const half = ((spec.z1 - spec.z0) / 2 + overhang) * (1 - t);
  const zc = (spec.z0 + spec.z1) / 2;
  const base = spec.y1 + t * rise + THATCH.lift;
  const profile: ProfilePoint[] = [[zc - half, 0], [zc + half, 0], [zc, rise * (1 - t)]];
  const upper = prism(spec.x0 - overhang * 0.6, spec.x1 + overhang * 0.6, profile, base);
  shape.add(upper, shadeVariant(color, THATCH.salt, 0, THATCH.darken), color);
  const top = spec.y1 + rise + THATCH.lift;
  const cap = THATCH.capHalfWidth;
  const x0 = spec.x0 - overhang;
  const x1 = spec.x1 + overhang;
  shape.addBox({ x0, x1, z0: zc - cap, z1: zc + cap, y0: top - 0.05, y1: top + THATCH.capHeight }, SHAPE_COLORS.ridge);
}
