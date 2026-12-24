// The build bar's way into the technology tree: a button beside the tabs that also shows how far research is.
import type { TextScope } from '../i18n/text-scope';
import type { ResearchView } from '../sim/research';
import { iconSvg } from './icons';
import { awaitsKeep, researchPercent } from './technology-text';

/** The key that opens the tree as well; see `TechnologyInput`. */
const KEY = 'U';

export class TechnologyButton {
  private readonly element: HTMLButtonElement;
  /** Shows the key, or how far the current research is. */
  private readonly badge: HTMLSpanElement;
  /** What the words were last written for, so that a frame without news touches nothing. */
  private shown = '';

  /** Builds the button inside `parent`, hidden until the first `update`; `onClick` opens the tree. */
  public constructor(parent: HTMLElement, private readonly texts: TextScope, onClick: () => void) {
    const button = parent.appendChild(document.createElement('button'));
    this.element = button;
    button.type = 'button';
    button.className = 'technology';
    button.hidden = true;
    button.setAttribute('aria-haspopup', 'dialog');
    button.insertAdjacentHTML('beforeend', iconSvg('technology'));
    const label = button.appendChild(document.createElement('span'));
    label.className = 'label';
    texts.bind(label, (m) => m.technology.button);
    this.badge = button.appendChild(document.createElement('span'));
    this.badge.className = 'key';
    button.addEventListener('click', () => {
      // Drop focus so Space or Enter later does not press the button again.
      button.blur();
      onClick();
    });
  }

  /** Shows how `research` stands; null (no realm of the player's own) hides the button. Cheap; call every frame. */
  public update(research: ResearchView | null): void {
    const news = research ? `${research.current} ${researchPercent(research)} ${awaitsKeep(research)}` : '';
    if (news === this.shown) return;
    this.shown = news;
    this.element.hidden = research === null;
    if (!research) return;
    const { current } = research;
    const [percent, waiting] = [researchPercent(research), awaitsKeep(research)];
    this.texts.bind(this.badge, (m) => current === null ? KEY : m.technology.percent(percent));
    this.texts.bindAttribute(this.element, 'title', (m) => {
      const tip = m.build.toolTip(m.technology.title, KEY);
      if (current !== null) return tip + ' · ' + m.technology.underwayWith(m.technology.names[current], percent);
      return waiting ? tip + ' · ' + m.technology.needsKeep : tip;
    });
  }
}
