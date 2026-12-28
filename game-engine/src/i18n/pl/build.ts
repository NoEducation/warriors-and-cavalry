// The build bar, costs, the facing panel, the resource bar and the minimap's buttons, in Polish.
import { ResourceKind } from '../../sim/resource-kind';
import type { Messages } from '../messages';
import { plural } from '../plural';

export const build: Messages['build'] = {
  categories: { castle: 'Zamek', industry: 'Przemysł', food: 'Żywność', town: 'Osada' },
  groups: { walls: 'Mury', gates: 'Bramy', towers: 'Wieże', military: 'Wojsko' },
  groupOptions: (count) => `${count} ${plural('pl', count, { one: 'opcja', few: 'opcje', many: 'opcji' })}`,
  groupTip: (name, options) => `${name}: ${options}`,
  tools: {
    keep: 'Twierdza',
    hovel: 'Chata',
    woodcutter: 'Drwal',
    quarry: 'Kamieniołom',
    farm: 'Pole',
    thinWall: 'Cienki mur',
    lowWall: 'Niski mur',
    wall: 'Mur',
    greatWall: 'Wielki mur',
    gate: 'Brama',
    greatGate: 'Wielka brama',
    tower: 'Wieża',
    roundTower: 'Okrągła wieża',
    stairs: 'Schody',
    siegeWorkshop: 'Warsztat oblężniczy',
    barracks: 'Koszary',
    ironMine: 'Kopalnia',
    blacksmith: 'Kuźnia',
    armourer: 'Płatnerz',
    demolish: 'Burzenie',
  },
  // After a number Polish takes the genitive: 50 drewna, 40 kamienia.
  amounts: {
    [ResourceKind.Wood]: 'drewna',
    [ResourceKind.Stone]: 'kamienia',
    [ResourceKind.Food]: 'żywności',
    [ResourceKind.Iron]: 'żelaza',
    [ResourceKind.Swords]: 'mieczy',
    [ResourceKind.Armour]: 'zbroi',
  },
  free: 'za darmo',
  toolTip: (name, key) => `${name} (${key})`,
  limit: (left, limit) => `Można zbudować jeszcze ${left} (limit ${limit})`,
  buildTip: (name, key, cost) => `${name} (${key}): ${cost}`,
  wallLine: (wall, pieces) => `${wall}: ${pieces} ${plural('pl', pieces, { one: 'odcinek', few: 'odcinki', many: 'odcinków' })}`,
  wallRepairs: (count) => `${count} ${plural('pl', count, { one: 'naprawa', few: 'naprawy', many: 'napraw' })}`,
  facing: {
    directions: { north: 'północ', east: 'wschód', south: 'południe', west: 'zachód' },
    line: (direction, auto) => `Kierunek: ${direction}${auto ? ' (auto)' : ''}`,
    turnLeft: 'Obróć w lewo (Shift+R)',
    turnRight: 'Obróć w prawo (R)',
    auto: 'Auto',
    autoTip: 'Ustaw tak, jak wskazują sąsiednie mury',
  },
  resourceBar: { workersTip: 'Pracownicy / limit pracowników', soldiersTip: 'Żołnierze / limit żołnierzy' },
  minimap: {
    hint: 'Kliknij, aby przesunąć kamerę. Użyj kółka myszy, aby zmienić skalę. Czerwona igła wskazuje kierunek patrzenia kamery.',
    zoomOut: 'Oddal minimapę',
    zoomIn: 'Przybliż minimapę',
  },
};
