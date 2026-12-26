// Every part of the human figures, each built in its own joint's space (the joint at the origin, facing +z).
import { ARMY_PARTS } from './figure/army-parts';
import { BODY_PARTS } from './figure/body-parts';
import { BUNDLE_PARTS } from './figure/bundle-parts';
import { GARB_PARTS } from './figure/garb-parts';
import { HEAVY_PARTS } from './figure/heavy-parts';
import { HORSE_HEAD_PARTS } from './figure/horse-head-parts';
import { HORSE_PARTS } from './figure/horse-parts';
import { LIGHT_RIDER_PARTS } from './figure/light-rider-parts';
import { RIDER_PARTS } from './figure/rider-parts';
import { IMPROVED_PARTS } from './figure/improved-parts';
import { MARKSMAN_PARTS } from './figure/marksman-parts';
import type { PartShape } from './figure/part-piece';
import type { PeasantPart } from './figure/peasant-part';
import { SHOT_PARTS } from './figure/shot-parts';
import { SOLDIER_PARTS } from './figure/soldier-parts';
import { TOOL_PARTS } from './figure/tool-parts';

export { PEASANT_JOINTS } from './figure/figure-joints';
export type { PartPiece } from './figure/part-piece';
export { PeasantPart } from './figure/peasant-part';

/** The pieces of each part, joint-local and facing +z. */
export const PEASANT_PART_PIECES: Readonly<Record<PeasantPart, PartShape>> = Object.freeze({
  ...BODY_PARTS,
  ...GARB_PARTS,
  ...TOOL_PARTS,
  ...BUNDLE_PARTS,
  ...SOLDIER_PARTS,
  ...HEAVY_PARTS,
  ...IMPROVED_PARTS,
  ...MARKSMAN_PARTS,
  ...HORSE_PARTS,
  ...HORSE_HEAD_PARTS,
  ...RIDER_PARTS,
  ...LIGHT_RIDER_PARTS,
  ...ARMY_PARTS,
  ...SHOT_PARTS,
});
