// Animal part shapes in vertex colours, one geometry per part, each with its joint at the origin.
import type * as THREE from 'three';
import { ANIMAL_PART_PIECES, type AnimalPart } from './animal-parts';
import { PeasantGeometryFactory } from './peasant-geometry-factory';

export class AnimalGeometryFactory {
  private readonly shapes = new PeasantGeometryFactory();

  /** Builds the geometry of `part`, `light` or full, like a peasant part; the caller owns and disposes the result. */
  public create(part: AnimalPart, light = false): THREE.BufferGeometry {
    return this.shapes.merge(ANIMAL_PART_PIECES[part], `animal part ${part}`, light);
  }
}
