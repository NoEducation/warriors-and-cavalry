// Which build bar tools the player may use in the current phase of the opening.
import { OPENING_KINDS, type OpeningView } from '../sim/opening';
import type { BuildTool } from './build-tool';

/**
 * True when `tool` may be used now: during the opening only the opening buildings not yet placed (and demolish);
 * nothing once the game is lost; everything while playing or in a world without a match (`opening` null).
 */
export function toolAllowed(tool: Exclude<BuildTool, null>, opening: OpeningView | null): boolean {
  if (!opening || opening.phase === 'playing') return true;
  if (opening.phase === 'lost') return false;
  if (tool.type !== 'build') return true;
  const i = OPENING_KINDS.indexOf(tool.kind);
  return i >= 0 && !opening.placed[i];
}
