// Where each kind of building carries its torches: on which sides, how far along them and how high.
import { type Facing, facesNorthSouth } from '../../sim/facing';
import { ObjectKind } from '../../sim/object-kind';
import { walkLift } from '../../sim/stand-height';
import { hasWallWalk } from '../../sim/wall-kind';

/** A place for a torch on a side of a building's footprint. */
export interface TorchSpot {
  readonly side: Facing;
  /** Share of the way along the side: from west to east, or from north to south. */
  readonly along: number;
  /** Height above the floor where the torch meets the wall. */
  readonly height: number;
}

/** What decides a building's torches. */
export interface TorchBearer {
  readonly kind: ObjectKind;
  readonly tx: number;
  readonly ty: number;
  readonly facing?: Facing;
}

/** Long walls carry a torch on every this many pieces. */
export const WALL_TORCH_STEP = 4;

/** Height of a wall's torch, as a share of its walk's height. */
const WALL_TORCH_HEIGHT = 0.75;
const LOW = 0.95;
const HIGH = 1.25;
const SIDES: readonly Facing[] = ['north', 'east', 'south', 'west'];

const spot = (side: Facing, along: number, height = LOW): TorchSpot => ({ side, along, height });

const HOUSE = [spot('south', 0.8), spot('north', 0.25)];
const WORKSHOP = [spot('south', 0.2), spot('south', 0.8), spot('north', 0.5)];
const FIELD = [spot('south', 0.1), spot('south', 0.9), spot('north', 0.1), spot('north', 0.9)];
const KEEP = [
  spot('south', 0.2, HIGH), spot('south', 0.8, HIGH), spot('east', 0.35, HIGH), spot('east', 0.75, HIGH),
  spot('north', 0.3, HIGH), spot('north', 0.7, HIGH), spot('west', 0.3, HIGH), spot('west', 0.7, HIGH),
];
const TOWER = SIDES.map((side) => spot(side, 0.24, HIGH));

const SPOTS: Readonly<Partial<Record<ObjectKind, readonly TorchSpot[]>>> = {
  [ObjectKind.Keep]: KEEP,
  [ObjectKind.Tower]: TOWER,
  // Its round side comes nearest the footprint's edge in the middle.
  [ObjectKind.RoundTower]: SIDES.map((side) => spot(side, 0.5, 1.4)),
  [ObjectKind.Barracks]: WORKSHOP,
  [ObjectKind.Quarry]: WORKSHOP,
  [ObjectKind.SiegeWorkshop]: WORKSHOP,
  [ObjectKind.WheatFarm]: FIELD,
};

/** The torches of `building`; a wall with a walk has them on its open sides, `parapets`, and only on every fourth piece, a thin wall none. */
export function torchSpots(building: TorchBearer, parapets: readonly Facing[] = []): readonly TorchSpot[] {
  const { kind, facing } = building;
  if (kind === ObjectKind.ThinWall) return [];
  if (hasWallWalk(kind)) return wallSpots(building, parapets);
  if (kind === ObjectKind.Gate || kind === ObjectKind.GreatGate) {
    // On both outer faces of the passage, beside the arch.
    const faces: readonly Facing[] = facing !== undefined && facesNorthSouth(facing) ? ['north', 'south'] : ['east', 'west'];
    return faces.flatMap((side) => [spot(side, 0.1, HIGH - 0.2), spot(side, 0.9, HIGH - 0.2)]);
  }
  // On one flank: the wall they climb to stands at their end.
  if (kind === ObjectKind.Stairs) return [facesNorthSouth(facing ?? 'north') ? spot('east', 0.5, 0.4) : spot('south', 0.5, 0.4)];
  return SPOTS[kind] ?? HOUSE;
}

/** Along a wall the torches change sides, so both the yard and the land outside get light. */
function wallSpots({ kind, tx, ty }: TorchBearer, parapets: readonly Facing[]): readonly TorchSpot[] {
  if (parapets.length === 0 || (tx + ty) % WALL_TORCH_STEP !== 0) return [];
  return [spot(parapets[((tx + ty) / WALL_TORCH_STEP) % parapets.length], 0.5, WALL_TORCH_HEIGHT * walkLift(kind, 0, 0))];
}
