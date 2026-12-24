// The technology tree dialog, in English.
import { Technology } from '../../sim/technology';

const names: Readonly<Record<Technology, string>> = {
  [Technology.SharpAxes]: 'Sharp axes',
  [Technology.Sawpit]: 'Sawpit',
  [Technology.CropRotation]: 'Crop rotation',
  [Technology.HeavyPlough]: 'Heavy plough',
  [Technology.StoneHoist]: 'Stone hoist',
  [Technology.StoneSaws]: 'Stone saws',
  [Technology.DeepShafts]: 'Deep shafts',
  [Technology.GreatBellows]: 'Great bellows',
  [Technology.TemperedSpears]: 'Tempered spears',
  [Technology.MailHauberks]: 'Mail hauberks',
  [Technology.BodkinArrows]: 'Bodkin arrows',
  [Technology.Longbows]: 'Longbows',
  [Technology.MasterArchers]: 'Master archers',
  [Technology.Crossbows]: 'Crossbows',
  [Technology.TemperedPlate]: 'Tempered plate',
  [Technology.Destriers]: 'Destriers',
};

const about: Readonly<Record<Technology, string>> = {
  [Technology.SharpAxes]: 'A grindstone in every yard keeps the axes keen.',
  [Technology.Sawpit]: 'Two men and a long saw cut a trunk into boards under a roof.',
  [Technology.CropRotation]: 'Beans rest the soil beside the wheat, and compost feeds it.',
  [Technology.HeavyPlough]: 'A wheeled plough with an iron share turns the heaviest ground.',
  [Technology.StoneHoist]: 'A treadwheel crane lifts blocks no team could carry.',
  [Technology.StoneSaws]: 'Saw frames cut the blocks square before they leave the quarry.',
  [Technology.DeepShafts]: 'A winding frame raises ore from far below the first seam.',
  [Technology.GreatBellows]: 'Hotter fires under taller chimneys speed the smith and the armourer.',
  [Technology.TemperedSpears]: 'Long winged spearheads that hold their edge.',
  [Technology.MailHauberks]: 'Spearmen wear a coat of mail over the jerkin.',
  [Technology.BodkinArrows]: 'Narrow steel points pierce what broad heads glance off.',
  [Technology.Longbows]: 'A bow as tall as the archer shoots farther and harder.',
  [Technology.MasterArchers]: 'Veterans in padded coats and feathered caps, quick on the string.',
  [Technology.Crossbows]: 'Trains crossbowmen: slow to load, but each bolt strikes like a lance.',
  [Technology.TemperedPlate]: 'Better steel, a crest on the helm and a surcoat in your colours.',
  [Technology.Destriers]: 'Trains mounted knights: twice as fast, but horses keep to the ground.',
};

export const technology = {
  title: 'Technology tree',
  open: 'Technology tree',
  /** The keep's button while something is researched. */
  openBusy: (name: string, percent: number): string => `${name} · ${percent}%`,
  close: 'Close',
  paths: { economy: 'Economy', war: 'War' },
  names,
  about,
  states: { finished: 'Researched', current: 'Under way', available: 'Available', locked: 'Locked' },
  progress: 'Research progress',
  cost: 'Cost',
  time: (seconds: number): string => `Takes ${seconds} s`,
  /** `name` is the technology that must come first. */
  needs: (name: string): string => `Needs: ${name}`,
  effects: 'Effect',
  start: 'Research',
  underway: (percent: number): string => `Under way: ${percent}%`,
  /** A line of the effect list: what changes, from `before` to `after`. */
  change: (what: string, before: string, after: string): string => `${what}: ${before} → ${after}`,
  fact: (what: string, value: string): string => `${what}: ${value}`,
  /** `amount` carries its resource: `4 wood`. */
  yields: (amount: string, seconds: number): string => `${amount} every ${seconds} s`,
  stats: { hitPoints: 'Health', damage: 'Damage', reach: 'Range', strike: 'Attack interval' },
  seconds: (value: number): string => `${value} s`,
  newUnit: (unit: string): string => `New soldier at the Barracks: ${unit}`,
  paused: 'Your upgraded keep has fallen: research waits until you have one again.',
  needsKeep: 'Upgrade your keep to open the technology tree',
  finished: (name: string): string => `Research finished: ${name}`,
  lockedUnit: (name: string): string => `Needs the technology: ${name}`,
};
