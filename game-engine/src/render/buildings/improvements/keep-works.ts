// What the defence technologies add to the Keep's hall: broad buttresses, bands of dressed stone, then iron and spikes.
import type { WallFace } from '../detail-parts';
import { HALL, TOWER } from '../keep-parts';
import { type FaceFrame, faceFrame } from '../rough-geometry';
import type { ShapeBuilder } from '../shape-builder';
import { SHAPE_COLORS as C } from '../shape-parts';
import { addBand, addButtress, addSpike, addStuds } from './castle-works';

const SALT = 0xa71;
/** Pale limestone, so that the cladding stands out from the grey rubble. */
const LIMESTONE = 0xb3a88f;
/** Where buttresses stand along each face, clear of the forebuilding, the loops and the corner tower. */
const BUTTRESSES: readonly (readonly [face: WallFace, along: readonly number[]])[] = [
  ['south', [1.28, 2.72]], ['east', [0.72, 2.98]], ['north', [2.45, 3.22]], ['west', [1.95, 2.95]],
];

/** The part of a hall face the corner tower leaves free; all of it before the tower is built. */
function free(face: WallFace, upgraded: boolean): FaceFrame {
  const frame = faceFrame(HALL, face);
  if (!upgraded || (face !== 'north' && face !== 'west')) return frame;
  return { ...frame, from: face === 'north' ? TOWER.x1 : TOWER.z1 };
}

/** Adds what `level` improvements have built onto the hall; `upgraded` leaves room for the corner tower. */
export function addKeepWorks(shape: ShapeBuilder, upgraded: boolean, level: number): void {
  BUTTRESSES.forEach(([face, spots], i) => {
    const frame = free(face, upgraded);
    const salt = SALT + i * 100;
    if (level >= 1) spots.forEach((along, k) => addButtress(shape, frame, { along, width: 0.3, top: 1.34, foot: 0.3, head: 0.08 }, salt + k));
    if (level >= 2) for (const [k, y] of [0.5, 2.02].entries()) addBand(shape, frame, y, y + 0.13, 0.085, 6, LIMESTONE, salt + 20 + k * 10);
    if (level < 3) return;
    for (const [k, y] of [1.27, 2.2].entries()) {
      addBand(shape, frame, y, y + 0.08, 0.1, 1, C.iron, salt + 60 + k);
      addStuds(shape, frame, y + 0.04, 0.1, 6);
    }
  });
  if (level < 3) return;
  for (const [x, z] of [[HALL.x1, HALL.z0], [HALL.x1, HALL.z1], [HALL.x0, HALL.z1]]) addSpike(shape, x, HALL.y1 + 0.42, z, 0.5);
}
