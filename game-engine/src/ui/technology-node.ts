// One technology in the tree: a plaque with its picture, name, level marks and state, joined to the one it needs.
import type { TextScope } from '../i18n/text-scope';
import { TECHNOLOGIES, type Technology } from '../sim/technology';
import { iconSvg } from './icons';
import { technologyIcon } from './technology-icons';
import type { TechnologyState } from './technology-text';

export class TechnologyNode {
  /** The plaque, a button that selects the technology. */
  public readonly button: HTMLButtonElement;
  private readonly state: HTMLSpanElement;
  private readonly progress: HTMLProgressElement;
  private shown = '';

  /** Builds the plaque in the grid `parent`, its words bound in `texts`; `onSelect` runs on a click. */
  public constructor(parent: HTMLElement, private readonly texts: TextScope, private readonly technology: Technology, onSelect: () => void) {
    const { row, column, needs, effect } = TECHNOLOGIES[technology];
    const button = (this.button = parent.appendChild(document.createElement('button')));
    button.type = 'button';
    button.style.gridArea = `${row + 1} / ${column + 1}`;
    if (needs !== null) {
      // A rod from the plaque it needs: straight along the row, or down from the row above and across.
      const rod = button.appendChild(document.createElement('i'));
      rod.className = TECHNOLOGIES[needs].row === row ? 'rod' : 'rod down';
    }
    const picture = button.appendChild(document.createElement('span'));
    picture.className = 'picture';
    picture.innerHTML = iconSvg(technologyIcon(technology));
    const words = button.appendChild(document.createElement('span'));
    words.className = 'words';
    texts.bind(words.appendChild(document.createElement('strong')), (m) => m.technology.names[technology]);
    this.state = words.appendChild(document.createElement('span'));
    this.state.className = 'state';
    const marks = button.appendChild(document.createElement('span'));
    marks.className = 'marks';
    const levels = 'level' in effect ? effect.level : 0;
    marks.textContent = levels > 0 ? '◆'.repeat(levels) : '★';
    marks.setAttribute('aria-hidden', 'true');
    this.progress = button.appendChild(document.createElement('progress'));
    this.progress.max = 100;
    texts.bindAttribute(this.progress, 'aria-label', (m) => m.technology.progress);
    button.addEventListener('click', onSelect);
  }

  /** Shows where the technology stands, `percent` done when it is the current one, its `place` in the queue (0 for none), and whether it is selected. */
  public update(state: TechnologyState, percent: number, place: number, selected: boolean): void {
    if (this.progress.value !== percent) this.progress.value = percent;
    const shown = `${state} ${place} ${selected}`;
    if (shown === this.shown) return;
    this.shown = shown;
    this.button.className = `node ${state}`;
    this.button.setAttribute('aria-pressed', String(selected));
    this.progress.hidden = state !== 'current';
    this.texts.bind(this.state, (m) => (place > 0 ? m.technology.queue.place(place) : m.technology.states[state]));
  }
}
