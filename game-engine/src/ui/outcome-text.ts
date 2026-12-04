// The banner a war match shows the home slot when it is out or the match has ended. No DOM.
import type { OutcomeView } from '../sim/world-command';

/** A banner's text and look: gold for a victory, blood-red for a defeat or a draw. */
export interface OutcomeBanner {
  readonly text: string;
  readonly kind: 'victory' | 'defeat';
}

/** The banner for `homeSlot` in `outcome`: victory, defeat or a draw; null while it still plays. */
export function outcomeBanner(outcome: OutcomeView, homeSlot: number): OutcomeBanner | null {
  if (outcome.phase === 'ended' && outcome.winner === homeSlot) return { text: 'Victory! The rival keep has fallen', kind: 'victory' };
  if (outcome.phase === 'ended' && outcome.winner === null) return { text: 'Draw: no castle stands', kind: 'defeat' };
  if (outcome.out.includes(homeSlot) || outcome.phase === 'ended') return { text: 'Defeat', kind: 'defeat' };
  return null;
}
