// The action menu in the bottom-right corner and the army summary it opens, in English.

export const actions = {
  /** Names the menu for screen readers. */
  menu: 'Actions',
  /** Each button's second tooltip line: what it is for. The technology tree's says how research stands instead. */
  technologyHint: 'Research improvements for your realm',
  armyHint: 'Every soldier you have, their health and who is in training',
  demolishHint: 'Click a building of yours to pull it down',
  army: {
    title: 'Your army',
    close: 'Close',
    /** How many soldiers of a kind there are. */
    count: (count: number): string => `×${count}`,
    /** How many more soldiers of a kind are queued. */
    inTraining: (count: number): string => `+${count} in training`,
    /** The health of all soldiers of a kind together, in percent of full health. */
    health: (percent: number): string => `Health ${percent}%`,
    empty: 'No soldiers yet. Train them at the Barracks.',
  },
};
