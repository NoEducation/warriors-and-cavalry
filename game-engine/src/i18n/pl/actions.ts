// The action menu in the bottom-right corner and the army summary it opens, in Polish.
import type { Messages } from '../messages';

export const actions: Messages['actions'] = {
  menu: 'Działania',
  technologyHint: 'Opracuj ulepszenia dla swojego królestwa',
  armyHint: 'Wszyscy twoi żołnierze, ich zdrowie i trwające szkolenie',
  demolishHint: 'Kliknij swoją budowlę, aby ją zburzyć',
  army: {
    title: 'Twoja armia',
    close: 'Zamknij',
    count: (count) => `×${count}`,
    inTraining: (count) => `+${count} w szkoleniu`,
    health: (percent) => `Zdrowie ${percent}%`,
    empty: 'Nie masz jeszcze żołnierzy. Wyszkol ich w koszarach.',
  },
};
