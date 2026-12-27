// The build bar's groups: similar buildings that share one button, which opens a popup with all of them.
import type { TextPick } from '../i18n/messages';
import type { IconName } from './icons';

/** The groups; a tool names its own in `BuildToolEntry.group`. */
export const BuildGroup = {
  Walls: 'walls',
  Gates: 'gates',
  Towers: 'towers',
  Military: 'military',
} as const;
export type BuildGroup = (typeof BuildGroup)[keyof typeof BuildGroup];

/** What a group's button shows. */
export interface BuildGroupEntry {
  readonly label: TextPick;
  readonly icon: IconName;
}

/** Each group's label and icon. */
export const BUILD_GROUPS: Readonly<Record<BuildGroup, BuildGroupEntry>> = Object.freeze({
  [BuildGroup.Walls]: { label: (m) => m.build.groups.walls, icon: 'wall' },
  [BuildGroup.Gates]: { label: (m) => m.build.groups.gates, icon: 'gate' },
  [BuildGroup.Towers]: { label: (m) => m.build.groups.towers, icon: 'tower' },
  [BuildGroup.Military]: { label: (m) => m.build.groups.military, icon: 'barracks' },
});
