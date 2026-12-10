// The start menu in English: the source every other language's start menu is checked against.

export const menu = {
  title: 'Warriors and Cavalry',
  titleLead: 'Warriors',
  titleTail: 'and Cavalry',
  entries: { computer: 'Play vs computer', raiders: 'Hold off raiders', online: 'Play online' },
  rollSeed: 'Roll a new seed',
  guest: 'Guest · saved in this browser',
  chronicle: { title: 'Chronicle', version: 'Version 0.1', latest: 'A new start screen over a living map' },
  tagline: 'Raise a keep, put your people to work, hold the land.',
  mapSeed: 'Map seed',
  random: 'Random',
  startGame: 'Start game',
  seedHint: 'A seed is a whole number from 0 to 4294967295.',
  opponent: 'Opponent',
  language: 'Language',
  server: {
    checking: 'Server: checking…',
    connected: (pingMs: number): string => `Server connected · ${pingMs} ms`,
    offline: 'Server not running: online play unavailable',
  },
  gameTypes: {
    raiders: { label: 'Raiders', description: 'Hold off the raider waves' },
    computer: { label: 'Computer', description: "Raise your castle against a rival lord's" },
    online: { label: 'Online', description: 'Play another player: create a lobby or join one' },
  },
};
