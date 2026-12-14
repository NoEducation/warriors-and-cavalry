// The start menu in Polish.
import type { Messages } from '../messages';

export const menu: Messages['menu'] = {
  title: 'Wojownicy',
  titleLead: 'Wojownicy',
  titleTail: 'i Kawaleria',
  entries: { computer: 'Graj z komputerem', raiders: 'Odpieraj najeźdźców', peaceful: 'Buduj w spokoju', online: 'Graj online' },
  rollSeed: 'Wylosuj nowe ziarno',
  guest: 'Gość · zapisano w tej przeglądarce',
  chronicle: { title: 'Kronika', version: 'Wersja 0.1', latest: 'Nowy ekran startowy nad żywą mapą' },
  mapSeed: 'Ziarno mapy',
  random: 'Losuj',
  seedHint: 'Ziarno mapy to liczba całkowita od 0 do 4294967295.',
  language: 'Język',
  sound: { button: 'Dźwięk', mute: 'Wycisz', music: 'Muzyka', effects: 'Efekty' },
  server: {
    checking: 'Serwer: sprawdzanie…',
    connected: (pingMs: number): string => `Serwer połączony · ${pingMs} ms`,
    offline: 'Serwer nie działa: gra online niedostępna',
  },
  setup: {
    openingTime: 'Czas na wzniesienie zamku',
    peacefulHints: {
      easy: '15 minut na start. Bez najazdów i rywali.',
      medium: '6 minut na start. Bez najazdów i rywali.',
      hard: '3 minuty na start. Bez najazdów i rywali.',
    },
    computerLevel: 'Komputer',
    raiderLevel: 'Fale najeźdźców',
    levels: { easy: 'Łatwy', medium: 'Średni', hard: 'Trudny' },
    computerHints: {
      easy: 'Buduje powoli, atakuje małymi grupami',
      medium: 'Pełny zamek, regularne ataki, broni Twierdzy',
      hard: 'Szybki i za murami, najpierw uderza w twoje farmy i drwali',
    },
    raiderHints: {
      easy: 'Późniejsze, mniejsze fale',
      medium: 'Fale takie jak zawsze',
      hard: 'Wczesne, duże fale z wieloma łucznikami',
    },
    start: 'Rozpocznij',
    back: 'Wstecz',
  },
};
