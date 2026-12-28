// Kinds of objects that stand on map tiles: footprints, costs, storage, housing, hit points, placement rules and
// production.
import type { Load } from './peasant-view';
import { NO_RESOURCES, type ResourceAmounts, ResourceKind, resources } from './resource-kind';
import { TileType } from './tiles';

export const ObjectKind = {
  Tree: 1,
  Keep: 2,
  Hovel: 3,
  WoodcutterHut: 4,
  Quarry: 7,
  WheatFarm: 8,
  Wall: 9,
  Gate: 10,
  Tower: 11,
  Stump: 12,
  Stairs: 13,
  Barracks: 14,
  IronMine: 15,
  Blacksmith: 16,
  Armourer: 17,
  SiegeWorkshop: 18,
  GreatGate: 19,
  LowWall: 20,
  GreatWall: 21,
  ThinWall: 22,
  RoundTower: 23,
} as const;
export type ObjectKind = (typeof ObjectKind)[keyof typeof ObjectKind];

/** A gate of either size: its owner's people walk through it, and it can be captured. */
export function isGate(kind: ObjectKind | undefined): boolean {
  return kind === ObjectKind.Gate || kind === ObjectKind.GreatGate;
}

/** How a building adds a resource: `yield` of `resource` every `cycleTicks` ticks while it can work. */
export interface ProductionInfo {
  readonly resource: ResourceKind;
  readonly cycleTicks: number;
  readonly yield: number;
  /** What its worker must fetch from storage before each cycle; absent when it makes something from nothing. */
  readonly input?: Load;
}

/** Static description of an object kind. The footprint is `width` x `height` tiles from the object's (tx, ty). */
export interface ObjectKindInfo {
  readonly width: number;
  readonly height: number;
  /** True when players may place it with a `placeBuilding` command (and demolish it). */
  readonly buildable: boolean;
  /** Paid when placed; half (rounded down) comes back when demolished. */
  readonly cost: ResourceAmounts;
  /** Added to the economy's capacity while the object stands; a Keep adds more as it is improved (`storageOf`). */
  readonly storage: ResourceAmounts;
  /** True when every footprint tile must be Grass (otherwise Grass or Sand). */
  readonly grassOnly: boolean;
  /** The mine ground every footprint tile must be (quarry ground, iron ore; no other kind may use it), or null. */
  readonly ground: TileType | null;
  /** True when footprint tiles may also be Rock (walls, gates and towers, so castles can stand on hills). */
  readonly rockAllowed: boolean;
  /** True when one of its tiles' edge neighbours must be a wall with a walk or a Tower (stairs lean on one). */
  readonly needsWall: boolean;
  /** True for gathering buildings, which may stand outside the home area (but not in another player's). */
  readonly gathering: boolean;
  /** Peasants this building houses while it stands. */
  readonly housing: number;
  /** Damage it takes before it falls; 0 when it cannot be attacked (trees, stumps). */
  readonly hitPoints: number;
  readonly production: ProductionInfo | null;
}

/** Shared values of the kinds that neither store, produce nor have extra placement rules. */
const PLAIN = {
  storage: NO_RESOURCES,
  grassOnly: false,
  ground: null,
  rockAllowed: false,
  needsWall: false,
  gathering: false,
  housing: 0,
  production: null,
} as const;

/** Shared values of the stone castle pieces: plain, buildable, and allowed on rock. */
const CASTLE = { ...PLAIN, buildable: true, rockAllowed: true } as const;

/** Freezes `value` and every object reachable from it, so no nested table entry can be changed at run time. */
function deepFreeze<T extends object>(value: T): T {
  for (const child of Object.values(value)) {
    if (typeof child === 'object' && child !== null) deepFreeze(child);
  }
  return Object.freeze(value);
}

/** Frozen all the way down (entries and their cost, storage and production); tune by editing the source. */
export const OBJECT_KINDS: Record<ObjectKind, ObjectKindInfo> = deepFreeze({
  [ObjectKind.Tree]: { ...PLAIN, hitPoints: 0, width: 1, height: 1, buildable: false, cost: NO_RESOURCES },
  [ObjectKind.Keep]: {
    ...PLAIN,
    hitPoints: 600,
    storage: resources(300, 300, 400, 200, 40, 40),
    width: 4,
    height: 4,
    buildable: true,
    cost: resources(50, 40, 0),
    housing: 4,
  },
  [ObjectKind.Hovel]: {
    ...PLAIN,
    hitPoints: 80,
    width: 2,
    height: 2,
    buildable: true,
    cost: resources(15, 0, 0),
    housing: 4,
  },
  [ObjectKind.WoodcutterHut]: {
    ...PLAIN,
    hitPoints: 80,
    width: 2,
    height: 2,
    buildable: true,
    cost: resources(20, 0, 0),
    gathering: true,
    production: { resource: ResourceKind.Wood, cycleTicks: 100, yield: 2 },
  },
  [ObjectKind.Quarry]: {
    ...PLAIN,
    hitPoints: 120,
    width: 3,
    height: 3,
    buildable: true,
    cost: resources(30, 0, 0),
    ground: TileType.Quarry,
    gathering: true,
    production: { resource: ResourceKind.Stone, cycleTicks: 150, yield: 4 },
  },
  [ObjectKind.WheatFarm]: {
    ...PLAIN,
    hitPoints: 80,
    width: 4,
    height: 4,
    buildable: true,
    cost: resources(20, 0, 0),
    grassOnly: true,
    gathering: true,
    production: { resource: ResourceKind.Food, cycleTicks: 200, yield: 2 },
  },
  [ObjectKind.Wall]: { ...CASTLE, hitPoints: 150, width: 1, height: 1, cost: resources(0, 2, 0) },
  [ObjectKind.LowWall]: { ...CASTLE, hitPoints: 80, width: 1, height: 1, cost: resources(0, 1, 0) },
  [ObjectKind.GreatWall]: { ...CASTLE, hitPoints: 300, width: 1, height: 1, cost: resources(0, 5, 0) },
  [ObjectKind.ThinWall]: { ...CASTLE, hitPoints: 60, width: 1, height: 1, cost: resources(0, 1, 0) },
  [ObjectKind.Gate]: { ...CASTLE, hitPoints: 200, width: 1, height: 1, cost: resources(0, 6, 0) },
  [ObjectKind.GreatGate]: { ...CASTLE, hitPoints: 600, width: 2, height: 2, cost: resources(20, 30, 0) },
  [ObjectKind.Tower]: { ...CASTLE, hitPoints: 400, width: 2, height: 2, cost: resources(0, 20, 0) },
  [ObjectKind.RoundTower]: { ...CASTLE, hitPoints: 800, width: 2, height: 2, cost: resources(20, 50, 0) },
  [ObjectKind.Stump]: { ...PLAIN, hitPoints: 0, width: 1, height: 1, buildable: false, cost: NO_RESOURCES },
  [ObjectKind.SiegeWorkshop]: {
    ...PLAIN, hitPoints: 200, width: 3, height: 3, buildable: true, cost: resources(40, 15, 0),
  },
  [ObjectKind.Barracks]: {
    ...PLAIN,
    hitPoints: 200,
    width: 3,
    height: 3,
    buildable: true,
    cost: resources(40, 10, 0),
  },
  [ObjectKind.IronMine]: {
    ...PLAIN,
    hitPoints: 100,
    width: 2,
    height: 2,
    buildable: true,
    cost: resources(30, 0, 0),
    ground: TileType.IronOre,
    gathering: true,
    production: { resource: ResourceKind.Iron, cycleTicks: 200, yield: 3 },
  },
  [ObjectKind.Blacksmith]: {
    ...PLAIN,
    hitPoints: 120,
    width: 2,
    height: 2,
    buildable: true,
    cost: resources(40, 10, 0),
    grassOnly: true,
    production: { resource: ResourceKind.Swords, cycleTicks: 300, yield: 1, input: { resource: ResourceKind.Iron, amount: 2 } },
  },
  [ObjectKind.Armourer]: {
    ...PLAIN,
    hitPoints: 120,
    width: 2,
    height: 2,
    buildable: true,
    cost: resources(40, 10, 0),
    grassOnly: true,
    production: { resource: ResourceKind.Armour, cycleTicks: 400, yield: 1, input: { resource: ResourceKind.Iron, amount: 3 } },
  },
  [ObjectKind.Stairs]: { ...CASTLE, hitPoints: 60, width: 1, height: 1, cost: resources(0, 3, 0), needsWall: true },
});
