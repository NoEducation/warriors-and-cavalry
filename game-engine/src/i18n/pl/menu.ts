// The start menu in Polish.
import type { Messages } from '../messages';

export const menu: Messages['menu'] = {
  title: 'Wojownicy',
  titleLead: 'Wojownicy',
  titleTail: 'i Kawaleria',
  entries: { computer: 'Graj z komputerem', raiders: 'Odpieraj najeźdźców', online: 'Graj online' },
  rollSeed: 'Wylosuj nowe ziarno',
  guest: 'Gość · zapisano w tej przeglądarce',
  chronicle: { title: 'Kronika', version: 'Wersja 0.1', latest: 'Nowy ekran startowy nad żywą mapą' },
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
