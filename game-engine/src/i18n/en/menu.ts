// The start menu in English: the source every other language's start menu is checked against.

export const menu = {
  title: 'Warriors and Cavalry',
  titleLead: 'Warriors',
  titleTail: 'and Cavalry',
  entries: { computer: 'Play vs computer', raiders: 'Hold off raiders', peaceful: 'Build in peace', online: 'Play online' },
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
  setup: {
    openingTime: 'Time to raise your castle',
    peacefulHints: {
      easy: '15 minutes to start. No raids or rivals.',
      medium: '6 minutes to start. No raids or rivals.',
      hard: '3 minutes to start. No raids or rivals.',
    },
    computerLevel: 'Computer',
    raiderLevel: 'Raider waves',
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    computerHints: {
      easy: 'Slow to build, attacks in small groups',
      medium: 'A full castle, steady attacks, defends its Keep',
      hard: 'Fast and walled, strikes your farms and woodcutters first',
    },
    raiderHints: {
      easy: 'Later, smaller waves',
      medium: 'The waves as they have always come',
      hard: 'Early, large waves with many archers',
    },
    start: 'Start',
    back: 'Back',
  },
};
