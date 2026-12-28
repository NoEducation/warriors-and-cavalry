// What every kind in the game is called in English, keyed by the kind: adding a kind to the simulation without a name
// here fails the build.
import { AnimalKind } from '../../sim/animal-kind';
import { ObjectKind } from '../../sim/object-kind';
import { ResourceKind } from '../../sim/resource-kind';
import { TileType } from '../../sim/tiles';
import { UnitKind } from '../../sim/unit-kind';

/** Every kind's name, by what it is. */
export interface Names {
  readonly objects: Readonly<Record<ObjectKind, string>>;
  readonly units: Readonly<Record<UnitKind, string>>;
  readonly animals: Readonly<Record<AnimalKind, string>>;
  /** Lower-case, for use inside sentences: `50 wood`. */
  readonly resources: Readonly<Record<ResourceKind, string>>;
  readonly terrain: Readonly<Record<TileType, string>>;
}

export const names: Names = {
  objects: {
    [ObjectKind.Tree]: 'Tree',
    [ObjectKind.Keep]: 'Keep',
    [ObjectKind.Hovel]: 'Hovel',
    [ObjectKind.WoodcutterHut]: "Woodcutter's hut",
    [ObjectKind.Quarry]: 'Quarry',
    [ObjectKind.WheatFarm]: 'Wheat farm',
    [ObjectKind.ThinWall]: 'Thin wall',
    [ObjectKind.LowWall]: 'Low wall',
    [ObjectKind.Wall]: 'Wall',
    [ObjectKind.GreatWall]: 'Great wall',
    [ObjectKind.Gate]: 'Gate',
    [ObjectKind.GreatGate]: 'Great gate',
    [ObjectKind.Tower]: 'Tower',
    [ObjectKind.RoundTower]: 'Round tower',
    [ObjectKind.Stump]: 'Stump',
    [ObjectKind.Stairs]: 'Stairs',
    [ObjectKind.SiegeWorkshop]: 'Siege Workshop',
    [ObjectKind.Barracks]: 'Barracks',
    [ObjectKind.IronMine]: 'Iron mine',
    [ObjectKind.Blacksmith]: 'Blacksmith',
    [ObjectKind.Armourer]: 'Armourer',
  },
  units: {
    [UnitKind.Catapult]: 'Catapult', [UnitKind.BatteringRam]: 'Battering ram',
    [UnitKind.Spearman]: 'Spearman', [UnitKind.Archer]: 'Archer', [UnitKind.Berserker]: 'Berserker', [UnitKind.Knight]: 'Knight',
    [UnitKind.Crossbowman]: 'Crossbowman', [UnitKind.MountedKnight]: 'Mounted knight', [UnitKind.LightCavalry]: 'Light cavalry' },
  animals: { [AnimalKind.Deer]: 'Deer', [AnimalKind.Wolf]: 'Wolf' },
  resources: {
    [ResourceKind.Wood]: 'wood',
    [ResourceKind.Stone]: 'stone',
    [ResourceKind.Food]: 'food',
    [ResourceKind.Iron]: 'iron',
    [ResourceKind.Swords]: 'swords',
    [ResourceKind.Armour]: 'armour',
  },
  terrain: {
    [TileType.Water]: 'Water',
    [TileType.Sand]: 'Sand',
    [TileType.Grass]: 'Grass',
    [TileType.Rock]: 'Rock',
    [TileType.Quarry]: 'Quarry ground',
    [TileType.IronOre]: 'Iron ore',
  },
};
