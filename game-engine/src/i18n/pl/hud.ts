// The HUD, banners and warnings in Polish.
import type { Messages } from '../messages';
import { plural } from '../plural';

const RAIDERS = { one: 'najeźdźca', few: 'najeźdźcy', many: 'najeźdźców' };

export const hud: Messages['hud'] = {
  kingdom: {
    "moods": [
      "Rozpacz",
      "Strach",
      "Smutek",
      "Spokój",
      "Radość",
      "Rozkwit"
    ],
    "mood": "Zadowolenie",
    "hunger": "Brak żywności · −1% / 5s",
    "wait": "Poprawa za",
    "heal": "Poprawa · +1% / 4s",
    "danger": "Zagrożenie przy wejściu do twierdzy",
    "deaths": "Zabici chłopi",
    "full": "Pełne zadowolenie za około",
    "next": "Następny chłop",
    "skip": "Pomiń",
    "win": "Królestwo przetrwało",
    "loss": "Upadek królestwa",
    "restart": "Zagraj ponownie",
    "menu": "Menu główne",
    "view": "Zobacz królestwo",
    "results": "Wyniki",
    "stats": [
      "Odparte fale",
      "Straty wroga",
      "Straty własne",
      "Zebrane surowce"
    ]
  },
  objective: 'Zniszcz wszystkie wrogie twierdze, aby wygrać.',
  ally: 'sojusznik',
  computerAt: (level: string): string => `Komputer (${level.toLowerCase()})`,
  spectating: 'Twoja Twierdza upadła. Twój sojusznik walczy dalej.',
  attackOrder: (target) => `Atak · ${target} wroga`,
  moveOrder: (x, y) => `Ruch do (${x}, ${y})`,
  newMap: 'Nowa mapa',
  clock: (day, time) => `Dzień ${day} · ${time}`,
  paused: 'Pauza',
  onlineClockHint: 'W meczach online pauza i prędkość są stałe',
  seed: (seed) => `Ziarno mapy: ${seed}`,
  tileNone: 'Pole: —',
  tile: (tx, ty, terrain, height) => `Pole: ${tx}, ${ty} ${terrain} h=${height}`,
  fpsNone: 'FPS: —',
  fps: (fps) => `FPS: ${fps}`,
  raidNow: (raiders) => `Najazd! ${raiders} ${plural('pl', raiders, RAIDERS)}`,
  incoming: (n, clock, event) => `Fala ${n} · ${event === 'pincer' ? 'Dwie armie' : event === 'elite' ? 'Berserkerzy' : 'Atak'} za ${clock}`,
  fronts: (a, b) => `Dwie armie! Atak ${a} i ${b}`,
  raidNext: (clock) => `Najeźdźcy za ${clock}`,
  raidWarning: (raiders, from) =>
    `${raiders} ${plural('pl', raiders, { one: 'najeźdźca nadciąga', few: 'najeźdźcy nadciągają', many: 'najeźdźców nadciąga' })} ${from}!`,
  compass: {
    north: 'z północy',
    'north-east': 'z północnego wschodu',
    east: 'ze wschodu',
    'south-east': 'z południowego wschodu',
    south: 'z południa',
    'south-west': 'z południowego zachodu',
    west: 'z zachodu',
    'north-west': 'z północnego zachodu',
  },
  keepFallen: 'Twoja twierdza upadła',
  opening: { title: 'Wznieś swój zamek', lost: 'Twój zamek nie powstał na czas' },
  outcome: { victory: 'Zwycięstwo! Nie stoi już żadna wroga Twierdza', draw: 'Remis: nie stoi żaden zamek', defeat: 'Porażka' },
  production: {
    working: 'pracuje',
    noTrees: 'brak wolnych drzew',
    noInput: 'brak żelaza',
    workerFetching: 'przynosi żelazo',
    storageFull: 'skład pełny',
    noWorker: 'brak pracownika',
    workerOnTheWay: 'pracownik w drodze',
    workerDelivering: 'pracownik dostarcza',
    workerCannotReach: 'pracownik nie może dotrzeć',
    workplaceDangerous: 'zbyt niebezpiecznie',
  },
};
