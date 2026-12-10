// The start menu in English: the source every other language's start menu is checked against.

export const menu = {
  title: 'Warriors and Cavalry',
  titleLead: 'Warriors',
  titleTail: 'and Cavalry',
  entries: { computer: 'Play vs computer', raiders: 'Hold off raiders', online: 'Play online' },
  rollSeed: 'Roll a new seed',
  guest: 'Guest · saved in this browser',
  chronicle: { title: 'Chronicle', version: 'Version 0.1', latest: 'A new start screen over a living map' },
  mapSeed: 'Map seed',
  random: 'Random',
  seedHint: 'A seed is a whole number from 0 to 4294967295.',
  language: 'Language',
  sound: { button: 'Sound', mute: 'Mute', music: 'Music', effects: 'Effects' },
  server: {
    checking: 'Server: checking…',
    connected: (pingMs: number): string => `Server connected · ${pingMs} ms`,
    offline: 'Server not running: online play unavailable',
  },
};
