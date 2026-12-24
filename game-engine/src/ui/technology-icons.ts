// The picture of each technology: the building or the soldier it improves.
import type { ObjectKind } from '../sim/object-kind';
import { TECHNOLOGIES, type Technology } from '../sim/technology';
import { BUILD_TOOLS } from './build-tool';
import { type IconName, UNIT_ICONS } from './icons';

/** The icon of `technology`. */
export function technologyIcon(technology: Technology): IconName {
  const { effect } = TECHNOLOGIES[technology];
  if (effect.type === 'building') return buildingIcon(effect.kinds[0]);
  return effect.type === 'construct' ? buildingIcon(effect.kind) : UNIT_ICONS[effect.kind];
}

function buildingIcon(kind: ObjectKind): IconName {
  return BUILD_TOOLS.find(({ tool }) => tool?.type === 'build' && tool.kind === kind)?.icon ?? 'crest';
}
