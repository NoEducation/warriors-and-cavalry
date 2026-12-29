// The start menu in English: the source every other language's start menu is checked against.

export const menu = {
  title: 'Warriors and Cavalry',
  titleLead: 'Warriors',
  titleTail: 'and Cavalry',
  entries: { computer: 'Play vs computer', raiders: 'Hold off raiders', peaceful: 'Build in peace', online: 'Play online' },
  preparing: 'Opening the gates',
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
  lobby: {
    map: 'Map with the castle sites',
    drawing: 'Drawing the map…',
    notDrawn: 'The map could not be drawn. You can still start.',
    players: 'Players',
    level: 'Level',
    team: 'Team',
    teamOf: (team: number): string => `Team ${team}`,
    you: 'You',
    computer: (number: number): string => `Computer ${number}`,
    add: '+ Add computer',
    remove: (number: number): string => `Remove computer ${number}`,
    /** The button that trades castle sites with another player. */
    swap: (name: string): string => `Swap places with ${name}`,
    free: 'Free',
    siteOf: (site: number, who: string): string => `Castle site ${site}: ${who}`,
    /** What a press on the map does now, for the selected player. */
    tip: (name: string, you: boolean): string =>
      you ? 'Click a castle site on the map to start there. If a computer holds it, you swap places.' : `Click a castle site on the map to put ${name} there. Whoever holds it swaps places.`,
    tooFewPlayers: 'Add a computer to play against.',
    oneTeam: 'Everyone is on the same team. Move someone to another team.',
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
