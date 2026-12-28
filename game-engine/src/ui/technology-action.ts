// What the button under the selected technology does: research it now, line it up, or take it out of the queue. No DOM.
import type { TextPick } from '../i18n/messages';
import type { EconomyView } from '../sim/economy';
import type { ResearchView } from '../sim/research';
import { RESEARCH_QUEUE_LIMIT } from '../sim/research-queue';
import { TECHNOLOGIES, type Technology } from '../sim/technology';
import type { ResearchCommand } from '../sim/world-command';
import { awaitsKeep, researchPercent, technologyState } from './technology-text';

/** The command the button gives for `technology`; null when nothing can be done with it now. */
export function technologyAction(research: ResearchView, economy: EconomyView, technology: Technology): ResearchCommand['type'] | null {
  const state = technologyState(research, technology);
  if (state === 'queued') return 'unqueueResearch';
  if (!research.open || state === 'finished' || state === 'current' || state === 'locked') return null;
  if (state === 'available' && research.current === null && economy.canAfford(TECHNOLOGIES[technology].cost)) return 'research';
  return research.queue.length < RESEARCH_QUEUE_LIMIT ? 'queueResearch' : null;
}

/** The words on the button. */
export function actionText(research: ResearchView, economy: EconomyView, technology: Technology): TextPick {
  const state = technologyState(research, technology);
  const action = technologyAction(research, economy, technology);
  const percent = researchPercent(research);
  return (m) => {
    if (state === 'finished') return m.technology.states.finished;
    if (state === 'current') return m.technology.underway(percent);
    if (action === 'unqueueResearch') return m.technology.removeFromQueue;
    return action === 'queueResearch' ? m.technology.addToQueue : m.technology.start;
  };
}

/** The line over the button; a `warning` says what stands in the way, the others when it starts or is paid. */
export function actionNote(research: ResearchView, economy: EconomyView, technology: Technology): { readonly text: TextPick; readonly warning: boolean } {
  const state = technologyState(research, technology);
  const { cost, needs } = TECHNOLOGIES[technology];
  const warn = (text: TextPick): { text: TextPick; warning: boolean } => ({ text, warning: true });
  if (state === 'finished') return { text: () => '', warning: false };
  if (!research.open) return warn(awaitsKeep(research) ? (m) => m.technology.needsKeep : (m) => m.technology.paused);
  if (state === 'current') return { text: () => '', warning: false };
  if (state === 'locked' && needs !== null) return warn((m) => m.technology.needs(m.technology.names[needs]));
  const place = research.queue.indexOf(technology) + 1;
  if (place > 0) return { text: (m) => m.technology.queue.place(place), warning: false };
  const action = technologyAction(research, economy, technology);
  if (action === null) return warn((m) => m.failures.reasons.QueueFull);
  const missing = economy.missing(cost);
  if (research.current === null && missing !== null) return warn((m) => m.failures.notEnough[missing]);
  return { text: (m) => (action === 'queueResearch' ? m.technology.queue.payLater : ''), warning: false };
}
