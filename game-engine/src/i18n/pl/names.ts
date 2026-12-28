// What every kind in the game is called in Polish.
//
// Glossary (the owner's choices; keep later entries consistent with it):
//   Keep             twierdza
//   Hovel            chata
//   Woodcutter's hut chata drwala
//   seed             ziarno mapy
import { AnimalKind } from '../../sim/animal-kind';
import { ObjectKind } from '../../sim/object-kind';
import { ResourceKind } from '../../sim/resource-kind';
import { TileType } from '../../sim/tiles';
import { UnitKind } from '../../sim/unit-kind';
import type { Messages } from '../messages';

export const names: Messages['names'] = {
  objects: {
    [ObjectKind.Tree]: 'Drzewo',
    [ObjectKind.Keep]: 'Twierdza',
    [ObjectKind.Hovel]: 'Chata',
    [ObjectKind.WoodcutterHut]: 'Chata drwala',
    [ObjectKind.Quarry]: 'Kamieniołom',
    [ObjectKind.WheatFarm]: 'Pole pszenicy',
    [ObjectKind.ThinWall]: 'Cienki mur',
    [ObjectKind.LowWall]: 'Niski mur',
    [ObjectKind.Wall]: 'Mur',
    [ObjectKind.GreatWall]: 'Wielki mur',
    [ObjectKind.Gate]: 'Brama',
    [ObjectKind.GreatGate]: 'Wielka brama',
    [ObjectKind.Tower]: 'Wieża',
    [ObjectKind.RoundTower]: 'Okrągła wieża',
    [ObjectKind.Stump]: 'Pniak',
    [ObjectKind.Stairs]: 'Schody',
    [ObjectKind.SiegeWorkshop]: 'Warsztat oblężniczy',
    [ObjectKind.Barracks]: 'Koszary',
    [ObjectKind.IronMine]: 'Kopalnia żelaza',
    [ObjectKind.Blacksmith]: 'Kuźnia',
    [ObjectKind.Armourer]: 'Płatnerz',
  },
  units: {
    [UnitKind.Catapult]: 'Katapulta', [UnitKind.BatteringRam]: 'Taran',
    [UnitKind.Spearman]: 'Włócznik', [UnitKind.Archer]: 'Łucznik', [UnitKind.Berserker]: 'Berserker', [UnitKind.Knight]: 'Rycerz',
    [UnitKind.Crossbowman]: 'Kusznik', [UnitKind.MountedKnight]: 'Konny rycerz', [UnitKind.LightCavalry]: 'Lekka kawaleria' },
  animals: { [AnimalKind.Deer]: 'Jeleń', [AnimalKind.Wolf]: 'Wilk' },
  resources: {
    [ResourceKind.Wood]: 'drewno',
    [ResourceKind.Stone]: 'kamień',
    [ResourceKind.Food]: 'żywność',
    [ResourceKind.Iron]: 'żelazo',
    [ResourceKind.Swords]: 'miecze',
    [ResourceKind.Armour]: 'zbroje',
  },
  terrain: {
    [TileType.Water]: 'Woda',
    [TileType.Sand]: 'Piasek',
    [TileType.Grass]: 'Trawa',
    [TileType.Rock]: 'Skała',
    [TileType.Quarry]: 'Złoże kamienia',
    [TileType.IronOre]: 'Ruda żelaza',
  },
};
