// The opening stage's panel at the top of the screen: what to raise, what already stands, and the time left.
import { OPENING_KINDS, type OpeningView } from '../sim/opening';
import type { TextScope } from '../i18n/text-scope';
import { openingClockText } from './opening-text';

/** Under this many ticks left, the clock turns to the danger colour. */
const URGENT_TICKS = 300;

export class OpeningPanel {
  private readonly element: HTMLDivElement;
  private readonly objective: HTMLDivElement;
  private readonly clock: HTMLDivElement;
  private readonly rows: HTMLLIElement[] = [];
  /** What the panel last showed, so the DOM changes only when it does. */
  private shown = '';

  /**
   * Builds the panel, hidden, inside `root` (the element the HUD and banners sit in), its words bound in `texts`.
   * Create once at setup.
   */
  public constructor(root: HTMLElement, texts: TextScope) {
    this.element = root.appendChild(document.createElement('div'));
    this.element.className = 'panel opening-panel';
    this.element.hidden = true;
    texts.bind(this.element.appendChild(document.createElement('h2')), (m) => m.hud.opening.title);
    this.objective = this.element.appendChild(document.createElement('div'));
    this.objective.className = 'war-objective';
    texts.bind(this.objective, (m) => m.hud.objective);
    const list = this.element.appendChild(document.createElement('ul'));
    for (const kind of OPENING_KINDS) {
      const row = list.appendChild(document.createElement('li'));
      texts.bind(row, (m) => m.names.objects[kind]);
      this.rows.push(row);
    }
    this.clock = this.element.appendChild(document.createElement('div'));
    this.clock.className = 'opening-clock';
  }

  /** Shows `view` while the opening lasts; hides the panel otherwise (null: no match). Cheap; call every frame. */
  public update(view: OpeningView | null, war: boolean): void {
    const key = view ? `${war}|${view.phase}|${view.ticksLeft}|${view.placed.join(',')}` : '';
    if (key === this.shown) return;
    this.shown = key;
    this.element.hidden = view?.phase !== 'opening';
    this.objective.hidden = !war;
    if (!view) return;
    view.placed.forEach((placed, i) => this.rows[i].classList.toggle('done', placed));
    this.clock.textContent = openingClockText(view.ticksLeft);
    this.clock.classList.toggle('urgent', view.ticksLeft < URGENT_TICKS);
  }
}
