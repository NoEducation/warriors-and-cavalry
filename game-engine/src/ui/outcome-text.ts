// The banner a war match shows the home slot when it is out or the match has ended. No DOM.
import type { TextPick } from '../i18n/messages';
import type { OutcomeView } from '../sim/world-command';

/** A banner's text and look: gold for a victory, blood-red for a defeat or a draw. */
export interface OutcomeBanner {
  readonly text: TextPick;
  readonly kind: 'victory' | 'defeat';
}

/** The banner for `homeSlot` in `outcome`: victory, defeat or a draw; null while they or an ally still play. */
export function outcomeBanner(outcome: OutcomeView, homeSlot: number): OutcomeBanner | null {
  if (outcome.phase === 'ended' && outcome.winners.includes(homeSlot)) return { text: (m) => m.hud.outcome.victory, kind: 'victory' };
  if (outcome.phase === 'ended' && outcome.winners.length === 0) return { text: (m) => m.hud.outcome.draw, kind: 'defeat' };
  if (outcome.beaten.includes(homeSlot) || outcome.phase === 'ended') return { text: (m) => m.hud.outcome.defeat, kind: 'defeat' };
  return null;
}
