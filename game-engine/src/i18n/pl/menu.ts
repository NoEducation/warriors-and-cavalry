// The start menu in Polish.
import type { Messages } from '../messages';

export const menu: Messages['menu'] = {
  title: 'Wojownicy',
  tagline: 'Wznieś twierdzę, zatrudnij swoich ludzi, utrzymaj ziemię.',
  mapSeed: 'Ziarno mapy',
  random: 'Losuj',
  startGame: 'Rozpocznij grę',
  seedHint: 'Ziarno mapy to liczba całkowita od 0 do 4294967295.',
  opponent: 'Przeciwnik',
  language: 'Język',
  server: {
    checking: 'Serwer: sprawdzanie…',
    connected: (pingMs: number): string => `Serwer połączony · ${pingMs} ms`,
    offline: 'Serwer nie działa: gra online niedostępna',
  },
  gameTypes: {
    raiders: { label: 'Najeźdźcy', description: 'Odpieraj kolejne fale najeźdźców' },
    computer: { label: 'Komputer', description: 'Wznieś zamek przeciw twierdzy wrogiego pana' },
    online: { label: 'Online', description: 'Zagraj z innym graczem: utwórz lobby lub dołącz do istniejącego' },
  },
};
