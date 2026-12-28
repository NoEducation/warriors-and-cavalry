// The build bar, costs, the facing panel, the resource bar and the minimap's buttons, in English.
import type { Facing } from '../../sim/facing';
import { ResourceKind } from '../../sim/resource-kind';
import { plural } from '../plural';

export const build = {
  categories: { castle: 'Castle', industry: 'Industry', food: 'Food', town: 'Town' },
  /** The build bar's sections, each a popup of similar buildings. */
  groups: { walls: 'Walls', gates: 'Gates', towers: 'Towers', military: 'Military' },
  groupOptions: (count: number): string => `${count} ${plural('en', count, { one: 'option', many: 'options' })}`,
  groupTip: (name: string, options: string): string => `${name}: ${options}`,
  /** Each build bar button's short label. */
  tools: {
    keep: 'Keep',
    hovel: 'Hovel',
    woodcutter: 'Woodcutter',
    quarry: 'Quarry',
    farm: 'Farm',
    thinWall: 'Thin wall',
    lowWall: 'Low wall',
    wall: 'Wall',
    greatWall: 'Great wall',
    gate: 'Gate',
    greatGate: 'Great gate',
    tower: 'Tower',
    roundTower: 'Round tower',
    stairs: 'Stairs',
    siegeWorkshop: 'Siege Workshop',
    barracks: 'Barracks',
    ironMine: 'Iron mine',
    blacksmith: 'Blacksmith',
    armourer: 'Armourer',
    demolish: 'Demolish',
  },
  /** A resource after an amount: `50 wood`. */
  amounts: {
    [ResourceKind.Wood]: 'wood',
    [ResourceKind.Stone]: 'stone',
    [ResourceKind.Food]: 'food',
    [ResourceKind.Iron]: 'iron',
    [ResourceKind.Swords]: 'swords',
    [ResourceKind.Armour]: 'armour',
  } as Record<ResourceKind, string>,
  free: 'free',
  toolTip: (name: string, key: string): string => `${name} (${key})`,
  limit: (left: number, limit: number): string => `${left} more can be built (maximum ${limit})`,
  buildTip: (name: string, key: string, cost: string): string => `${name} (${key}): ${cost}`,
  wallLine: (wall: string, pieces: number): string => `${wall}: ${pieces} ${plural('en', pieces, { one: 'piece', many: 'pieces' })}`,
  wallRepairs: (count: number): string => `${count} ${plural('en', count, { one: 'repair', many: 'repairs' })}`,
  facing: {
    directions: { north: 'North', east: 'East', south: 'South', west: 'West' } as Record<Facing, string>,
    line: (direction: string, auto: boolean): string => `Facing ${direction}${auto ? ' (auto)' : ''}`,
    turnLeft: 'Turn anticlockwise (Shift+R)',
    turnRight: 'Turn clockwise (R)',
    auto: 'Auto',
    autoTip: 'Face the way the walls beside it suggest',
  },
  resourceBar: { workersTip: 'Workers / worker limit', soldiersTip: 'Soldiers / soldier limit' },
  minimap: {
    hint: 'Click to move the camera. Scroll to zoom. The red needle shows the camera direction.',
    zoomOut: 'Zoom the minimap out',
    zoomIn: 'Zoom the minimap in',
  },
};
