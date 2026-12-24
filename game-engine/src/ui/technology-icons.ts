// The picture of each technology: the building or the soldier it improves.
import type { ObjectKind } from '../sim/object-kind';
import type { ArmySkills } from '../sim/army-skills';
import { TECHNOLOGIES, type Technology } from '../sim/technology';
import { BUILD_TOOLS } from './build-tool';
import { type IconName, UNIT_ICONS } from './icons';

const SKILL_ICONS: Readonly<Record<keyof ArmySkills, IconName>> = Object.freeze({ toughness: 'armour', arms: 'swords' });

/** The icon of `technology`. */
export function technologyIcon(technology: Technology): IconName {
  const { effect } = TECHNOLOGIES[technology];
  if (effect.type === 'building') return buildingIcon(effect.kinds[0]);
  if (effect.type === 'army') return SKILL_ICONS[effect.skill];
  if (effect.type === 'gothicKeep') return 'gothicKeep';
  return effect.type === 'construct' ? buildingIcon(effect.kind) : UNIT_ICONS[effect.kind];
}

function buildingIcon(kind: ObjectKind): IconName {
  return BUILD_TOOLS.find(({ tool }) => tool?.type === 'build' && tool.kind === kind)?.icon ?? 'crest';
}
