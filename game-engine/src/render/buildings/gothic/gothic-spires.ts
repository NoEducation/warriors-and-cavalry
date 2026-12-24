// What makes the gothic keep rise: slate spires with gilded tips, pinnacles, turrets, flying buttresses and parapets.
import * as THREE from 'three';
import type { Facing } from '../../../sim/facing';
import { edgeBox, type WalkArea } from '../battlements';
import { blockFacets, facetGeometry, type Vec3 } from '../rough-geometry';
import type { ShapeBuilder } from '../shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from '../shape-parts';
import { GOTHIC_COLORS as G } from './gothic-plan';

/** Adds a wall box of coursed ashlar. */
export function addAshlar(shape: ShapeBuilder, spec: BoxSpec): void {
  shape.addBox(spec, G.ashlar, C.stone);
}

/** Adds a moulding of carved stone round `spec` between its heights, `out` proud. */
export function addMoulding(shape: ShapeBuilder, spec: BoxSpec, y0: number, y1: number, out: number): void {
  shape.addBox({ x0: spec.x0 - out, x1: spec.x1 + out, z0: spec.z0 - out, z1: spec.z1 + out, y0, y1 }, G.carved);
}

/** Adds an eight-sided slate spire on (x, y, z) with a gilded tip; `crockets` puts carved buds up its edges. */
export function addSpire(shape: ShapeBuilder, x: number, y: number, z: number, radius: number, height: number, crockets = false): void {
  shape.add(new THREE.CylinderGeometry(radius * 1.12, radius * 1.02, 0.07, 8).translate(x, y + 0.035, z), G.carved);
  shape.add(new THREE.ConeGeometry(radius, height, 8, 1, true).translate(x, y + 0.07 + height / 2, z), G.slate, C.hutRoof);
  const tip = y + 0.07 + height;
  shape.add(new THREE.OctahedronGeometry(0.045).translate(x, tip, z), G.crest);
  shape.add(new THREE.ConeGeometry(0.014, 0.2, 4).translate(x, tip + 0.12, z), G.crest);
  if (!crockets) return;
  for (let i = 1; i <= 4; i++) {
    const r = radius * (1 - i / 5.2);
    for (let k = 0; k < 4; k++) {
      const angle = (Math.PI / 2) * k;
      const at = y + 0.07 + (height * i) / 5.2;
      shape.add(new THREE.OctahedronGeometry(0.032).translate(x + r * Math.sin(angle), at, z + r * Math.cos(angle)), G.carved);
    }
  }
}

/** Adds an eight-sided turret from `y0` to `y1` with mouldings, under a spire of `spire` height. */
export function addTurret(shape: ShapeBuilder, x: number, z: number, y0: number, y1: number, radius: number, spire: number): void {
  shape.add(new THREE.CylinderGeometry(radius, radius, y1 - y0, 8, 1, true).translate(x, (y0 + y1) / 2, z), G.ashlar, C.stone);
  const ring = (y: number): void => {
    shape.add(new THREE.CylinderGeometry(radius * 1.16, radius * 1.16, 0.05, 8).translate(x, y, z), G.carved);
  };
  ring(y1 - 0.42);
  for (let k = 0; k < 4; k++) {
    const angle = Math.PI / 4 + (Math.PI / 2) * k;
    const r = radius * 0.93;
    const slit = new THREE.BoxGeometry(0.05, 0.22, 0.02).rotateY(angle).translate(x + r * Math.sin(angle), y1 - 0.2, z + r * Math.cos(angle));
    shape.add(slit, C.windowDark);
  }
  addSpire(shape, x, y1, z, radius * 1.1, spire);
}

/** Adds a square pinnacle of `width` standing on (x, y, z): a short shaft under a carved pyramid and bud. */
export function addPinnacle(shape: ShapeBuilder, x: number, y: number, z: number, width: number, height: number): void {
  const half = width / 2;
  const shaft = y + height * 0.38;
  addAshlar(shape, { x0: x - half, x1: x + half, z0: z - half, z1: z + half, y0: y, y1: shaft });
  const point = new THREE.ConeGeometry(width * 0.8, height * 0.62, 4, 1).rotateY(Math.PI / 4);
  shape.add(point.translate(x, shaft + height * 0.31, z), G.carved);
  shape.add(new THREE.OctahedronGeometry(width * 0.2).translate(x, y + height, z), G.carved);
}

/** Adds a flying buttress across x: a pier with its pinnacle centred on `pier`, and an arch from it up to the wall at `wall`. */
export function addFlyingButtress(shape: ShapeBuilder, pier: number, wall: number, z: number): void {
  const box = (half: number, y0: number, y1: number): BoxSpec => ({ x0: pier - half, x1: pier + half, z0: z - half, z1: z + half, y0, y1 });
  addAshlar(shape, box(0.13, 0, 0.55));
  addAshlar(shape, box(0.1, 0.55, 1.85));
  shape.addBox(box(0.125, 1.8, 1.87), G.carved);
  addPinnacle(shape, pier, 1.87, z, 0.17, 0.72);
  const steps = 4;
  const ring = (i: number): Vec3[] => {
    const t = i / steps;
    const x = pier + (wall - pier) * t;
    const top = 1.72 + 0.68 * t;
    const under = 1.3 + 0.86 * Math.sqrt(1 - (1 - t) ** 2);
    return [[x, under, z - 0.055], [x, under, z + 0.055], [x, top, z + 0.055], [x, top, z - 0.055]];
  };
  for (let i = 0; i < steps; i++) shape.add(facetGeometry(blockFacets(ring(i), ring(i + 1)).slice(2)), G.carved);
}

/** Adds a parapet on `sides` of `area` at height `walk`: a low wall under a row of small carved gables. */
export function addGabledParapet(shape: ShapeBuilder, area: WalkArea, sides: readonly Facing[], walk: number): void {
  for (const side of sides) {
    const across = side === 'north' || side === 'south';
    const [from, to] = across ? [area.x0, area.x1] : [area.z0, area.z1];
    addAshlar(shape, edgeBox(area, side, from, to, 0.08, walk - 0.02, walk + 0.17));
    const count = Math.max(2, Math.round((to - from) / 0.27));
    const step = (to - from) / count;
    for (let i = 0; i < count; i++) {
      const a = from + (i + 0.5) * step;
      const spec = edgeBox(area, side, a - 0.08, a + 0.08, 0.08, walk + 0.17, walk + 0.32);
      addAshlar(shape, spec);
      shape.add(gable(spec, 0.11, across), G.carved);
    }
  }
}

/** A gabled cap of `rise` on top of `spec`, its ridge along z when `across`, else along x. */
export function gable(spec: BoxSpec, rise: number, across: boolean): THREE.BufferGeometry {
  const { x0, x1, z0, z1, y1: y } = spec;
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const ends: Vec3[][] = across
    ? [[[x0, y, z0], [x1, y, z0], [mx, y + rise, z0]], [[x0, y, z1], [x1, y, z1], [mx, y + rise, z1]]]
    : [[[x0, y, z0], [x0, y, z1], [x0, y + rise, mz]], [[x1, y, z0], [x1, y, z1], [x1, y + rise, mz]]];
  return facetGeometry(blockFacets(ends[0], ends[1]));
}
