// The build bar, costs, the facing panel, the resource bar and the minimap's buttons, in Polish.
import { ResourceKind } from '../../sim/resource-kind';
import type { Messages } from '../messages';
import { plural } from '../plural';

export const build: Messages['build'] = {
  categories: { castle: 'Zamek', industry: 'Przemysł', food: 'Żywność', town: 'Osada' },
  tools: {
    keep: 'Twierdza',
    hovel: 'Chata',
    woodcutter: 'Drwal',
    stockpile: 'Skład',
    granary: 'Spichlerz',
    quarry: 'Kamieniołom',
    farm: 'Pole',
    wall: 'Mur',
    gate: 'Brama',
    tower: 'Wieża',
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
  limit: (count: number): string => `Limit ${count}`,
  buildTip: (name, key, cost) => `${name} (${key}): ${cost}`,
  wallLine: (pieces) => `Mur: ${pieces} ${plural('pl', pieces, { one: 'odcinek', few: 'odcinki', many: 'odcinków' })}`,
  facing: {
    directions: { north: 'północ', east: 'wschód', south: 'południe', west: 'zachód' },
    line: (direction, auto) => `Kierunek: ${direction}${auto ? ' (auto)' : ''}`,
    turnLeft: 'Obróć w lewo (Shift+R)',
    turnRight: 'Obróć w prawo (R)',
    auto: 'Auto',
    autoTip: 'Ustaw tak, jak wskazują sąsiednie mury',
  },
  resourceBar: { workersTip: 'Pracownicy / limit pracowników', soldiersTip: 'Wojsko / miejsca w koszarach i warsztatach oblężniczych' },
  minimap: {
    hint: 'Kliknij, aby przesunąć kamerę. Użyj kółka myszy, aby zmienić skalę. Czerwona igła wskazuje kierunek patrzenia kamery.',
    zoomOut: 'Oddal minimapę',
    zoomIn: 'Przybliż minimapę',
  },
};
