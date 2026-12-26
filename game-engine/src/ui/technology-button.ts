// The action menu's way into the technology tree: a button that also shows how far research is.
import type { TextScope } from '../i18n/text-scope';
import type { ResearchView } from '../sim/research';
import { ActionButton } from './action-button';
import { awaitsKeep, researchPercent } from './technology-text';

/** The key that opens the tree as well; see `TechnologyInput`. */
const KEY = 'U';

export class TechnologyButton {
  private readonly button: ActionButton;
  /** What the words were last written for, so that a frame without news touches nothing. */
  private shown = '';

  /** Builds the button inside `parent`, hidden until the first `update`; `onClick` opens the tree. */
  public constructor(parent: HTMLElement, texts: TextScope, onClick: () => void) {
    this.button = new ActionButton(parent, texts, {
      icon: 'technology',
      name: (m) => m.technology.title,
      hint: (m) => m.actions.technologyHint,
      key: KEY,
      onClick,
    });
    this.button.element.hidden = true;
    this.button.element.setAttribute('aria-haspopup', 'dialog');
  }

  /** Shows how `research` stands; null (no realm of the player's own) hides the button. Cheap; call every frame. */
  public update(research: ResearchView | null): void {
    const news = research ? `${research.current} ${researchPercent(research)} ${awaitsKeep(research)}` : '';
    if (news === this.shown) return;
    this.shown = news;
    this.button.element.hidden = research === null;
    if (!research) return;
    const { current } = research;
    const [percent, waiting] = [researchPercent(research), awaitsKeep(research)];
    this.button.setBadge((m) => current === null ? KEY : m.technology.percent(percent));
    this.button.setHint((m) => {
      if (current !== null) return m.technology.underwayWith(m.technology.names[current], percent);
      return waiting ? m.technology.needsKeep : m.actions.technologyHint;
    });
  }
}
