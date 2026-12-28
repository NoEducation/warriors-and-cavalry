// The streets of the computer's castle: the tiles inside its walls no plot may take.
import { Footprint } from '../sim/footprint';
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS } from '../sim/object-kind';
import { outwardStep } from './enemy-side';
import type { OuterWard } from './outer-ward';
import type { WallRing } from './wall-ring';

/**
 * One tile round the Keep, a way three tiles wide from it through the Gate and across the front court, and with a ward a
 * lane one tile wide inside the outer wall, which joins its Gates and the Gates of the cross walls.
 */
export function townStreets(keep: MapObject | null, ring: WallRing, ward: OuterWard | null): readonly Footprint[] {
  if (keep === null) return [];
  const { width, height } = OBJECT_KINDS[keep.kind];
  const streets = [new Footprint(keep.tx - 1, keep.ty - 1, width + 2, height + 2)];
  const outer = ward?.box ?? ring;
  const [dx, dy] = outwardStep(ring.side);
  const { tx, ty } = ring.gate;
  // From the Keep's side to the outer wall, whichever way the Gate faces.
  const [x0, x1] = dx === 0 ? [tx - 1, tx + 1] : dx < 0 ? [outer.x0, keep.tx] : [keep.tx + width - 1, outer.x1];
  const [y0, y1] = dy === 0 ? [ty - 1, ty + 1] : dy < 0 ? [outer.y0, keep.ty] : [keep.ty + height - 1, outer.y1];
  streets.push(new Footprint(x0, y0, x1 - x0 + 1, y1 - y0 + 1));
  if (ward !== null) {
    const [w, h] = [outer.x1 - outer.x0 + 1, outer.y1 - outer.y0 + 1];
    streets.push(
      new Footprint(outer.x0, outer.y0 + 1, w, 1), new Footprint(outer.x0, outer.y1 - 1, w, 1),
      new Footprint(outer.x0 + 1, outer.y0, 1, h), new Footprint(outer.x1 - 1, outer.y0, 1, h),
    );
  }
  return streets;
}
