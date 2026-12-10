// The online match's badge at the top right: which slot this player is, the ping, and "Waiting for server…" while
// late turns hold the game.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** What the badge shows. */
export interface OnlineBadgeView {
  /** The player's slot, shown counting from 1. */
  readonly slot: number;
  /** The last ping in milliseconds; null before the first. */
  readonly pingMs: number | null;
  /** True while the game waits for turns from the server. */
  readonly waiting: boolean;
}

/** The badge's text for `view`. */
export function onlineBadgeText(view: OnlineBadgeView): TextPick {
  if (view.waiting) return (m) => m.match.waitingForServer;
  const ping = view.pingMs === null ? null : Math.round(view.pingMs);
  return (m) => m.match.badge(view.slot + 1, ping);
}

export class OnlineBadge {
  private readonly element: HTMLDivElement;

  /**
   * Builds the badge inside `root` (the element the HUD sits in), its text bound in `texts`. Create once when an
   * online match starts.
   */
  public constructor(
    root: HTMLElement,
    private readonly texts: TextScope,
  ) {
    this.element = root.appendChild(document.createElement('div'));
    this.element.className = 'panel online-badge';
  }

  /** Shows `view`; cheap to call often: the DOM changes only when the text does. */
  public update(view: OnlineBadgeView): void {
    this.texts.bind(this.element, onlineBadgeText(view));
    this.element.classList.toggle('waiting', view.waiting);
  }
}
