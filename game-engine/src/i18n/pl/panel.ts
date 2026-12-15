// The building panel and its training section, in Polish.
import type { Messages } from '../messages';

export const panel: Messages['panel'] = {
  health: (current, max) => `Wytrzymałość ${current}/${max}`,
  makes: (amount, seconds) => `Wytwarza ${amount} co ${seconds} s`,
  worker: (status, progress) => `Pracownik: ${status}${progress === null ? '' : ` · ${progress}%`}`,
  noWorker: 'Potrzebny chłop: zbuduj więcej chat',
  workerCannotReach: 'Żaden chłop nie dotrze tu od twierdzy',
  houses: (housing, peasants) => `Mieści ${housing} · Chłopi ${peasants}`,
  stores: (list) => `Przechowuje ${list}`,
  upgrade: (wood, stone) => `Ulepsz twierdzę · ${wood} drewna, ${stone} kamienia`,
  upgradeBenefits: 'Limity po ulepszeniu',
  upgraded: 'Ulepszona twierdza · Limity',
  trainButton: (unit, cost) => `${unit} · ${cost}`,
  trainingProgress: 'Postęp szkolenia',
  cancel: 'Anuluj',
  cancelRecruit: (unit) => `Anuluj szkolenie · ${unit} · Zwrot do limitu magazynu`,
  nobodyTraining: 'Nikt się nie szkoli',
  training: (unit, percent) => `Szkolenie: ${unit} ${percent}%`,
  waiting: (count) => ` · ${count} w kolejce`,
  soldiers: (count) => `Żołnierze ${count}`,
  selected: (count) => `Wybrano żołnierzy: ${count}`,
  selectedKind: (unit, count) => `${unit} ×${count}`,
};
