// Low-poly animal part shapes in vertex colours, one geometry per part, each with its joint at the origin.
import type * as THREE from 'three';
import { ANIMAL_PART_PIECES, type AnimalPart } from './animal-parts';
import { PeasantGeometryFactory } from './peasant-geometry-factory';

export class AnimalGeometryFactory {
  private readonly boxes = new PeasantGeometryFactory();

  /** Builds the geometry of `part` from its boxes, like a peasant part; the caller owns and disposes the result. */
  public create(part: AnimalPart): THREE.BufferGeometry {
    return this.boxes.merge(ANIMAL_PART_PIECES[part], `animal part ${part}`);
  }
}
