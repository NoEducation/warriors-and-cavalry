// The online match's badge at the top right: which slot this player is, the ping, and "Waiting for server…" while
// late turns hold the game.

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
export function onlineBadgeText(view: OnlineBadgeView): string {
  if (view.waiting) return 'Waiting for server…';
  const ping = view.pingMs === null ? '' : ` · ${Math.round(view.pingMs)} ms`;
  return `Online · Player ${view.slot + 1}${ping}`;
}

export class OnlineBadge {
  private readonly element: HTMLDivElement;

  /** Builds the badge inside `root` (the element the HUD sits in). Create once when an online match starts. */
  public constructor(root: HTMLElement) {
    this.element = root.appendChild(document.createElement('div'));
    this.element.className = 'panel online-badge';
  }

  /** Shows `view`; cheap to call often: the DOM changes only when the text does. */
  public update(view: OnlineBadgeView): void {
    const text = onlineBadgeText(view);
    if (this.element.textContent !== text) this.element.textContent = text;
    this.element.classList.toggle('waiting', view.waiting);
  }
}
