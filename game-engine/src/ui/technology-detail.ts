// The details of the technology selected in the tree: what it is, what it changes, its price, and the button that researches or queues it.
import type { TextScope } from '../i18n/text-scope';
import type { EconomyView } from '../sim/economy';
import { TICKS_PER_SECOND } from '../sim/game-time';
import type { ResearchView } from '../sim/research';
import { RESOURCE_KINDS, type ResourceKind } from '../sim/resource-kind';
import { TECHNOLOGIES, type Technology } from '../sim/technology';
import type { ResearchCommand } from '../sim/world-command';
import { iconSvg, RESOURCE_ICONS } from './icons';
import { actionNote, actionText, technologyAction } from './technology-action';
import { technologyIcon } from './technology-icons';
import { effectLines, technologyState } from './technology-text';

/** The most effect lines a technology has: a new soldier's two matchups and four figures. */
const EFFECT_ROWS = 6;

export class TechnologyDetail {
  private readonly picture: HTMLSpanElement;
  private readonly name: HTMLHeadingElement;
  private readonly about: HTMLParagraphElement;
  private readonly effects: HTMLLIElement[] = [];
  private readonly prices = new Map<ResourceKind, HTMLSpanElement>();
  private readonly time: HTMLSpanElement;
  private readonly note: HTMLParagraphElement;
  private readonly button: HTMLButtonElement;
  private shown: Technology | null = null;
  /** What the button does for the shown technology; null for nothing. */
  private action: ResearchCommand['type'] | null = null;

  /** Builds the details inside `parent`, words bound in `texts`; `onAct` runs with what the button orders. */
  public constructor(parent: HTMLElement, private readonly texts: TextScope, private readonly onAct: (command: ResearchCommand) => void) {
    const section = parent.appendChild(document.createElement('section'));
    section.className = 'detail';
    section.setAttribute('aria-live', 'polite');
    const intro = section.appendChild(document.createElement('div'));
    intro.className = 'intro';
    this.picture = intro.appendChild(document.createElement('span'));
    this.picture.className = 'picture';
    this.name = intro.appendChild(document.createElement('h2'));
    this.about = intro.appendChild(document.createElement('p'));
    const root = section.appendChild(document.createElement('div'));
    root.className = 'terms';
    texts.bind(root.appendChild(document.createElement('h3')), (m) => m.technology.effects);
    const list = root.appendChild(document.createElement('ul'));
    for (let i = 0; i < EFFECT_ROWS; i++) this.effects.push(list.appendChild(document.createElement('li')));
    texts.bind(root.appendChild(document.createElement('h3')), (m) => m.technology.cost);
    const costs = root.appendChild(document.createElement('div'));
    costs.className = 'costs';
    for (const kind of RESOURCE_KINDS) {
      const price = costs.appendChild(document.createElement('span'));
      texts.bindAttribute(price, 'title', (m) => m.names.resources[kind]);
      this.prices.set(kind, price);
    }
    this.time = costs.appendChild(document.createElement('span'));
    this.note = root.appendChild(document.createElement('p'));
    this.note.className = 'note';
    this.button = root.appendChild(document.createElement('button'));
    this.button.type = 'button';
    this.button.className = 'primary';
    this.button.addEventListener('click', (event) => this.act(event));
  }

  /** Shows `technology` as it stands in `research`, payable or not from `economy`. Cheap to call every frame. */
  public update(technology: Technology, research: ResearchView, economy: EconomyView): void {
    if (technology !== this.shown) this.describe(technology);
    const { cost } = TECHNOLOGIES[technology];
    const state = technologyState(research, technology);
    const done = state === 'finished' || state === 'current';
    for (const [kind, price] of this.prices) {
      const className = !done && economy.amount(kind) < cost[kind] ? 'short' : '';
      if (price.className !== className) price.className = className;
    }
    this.action = technologyAction(research, economy, technology);
    if (this.button.disabled !== (this.action === null)) this.button.disabled = this.action === null;
    this.texts.bind(this.button, actionText(research, economy, technology));
    const { text, warning } = actionNote(research, economy, technology);
    const className = warning ? 'note warning' : 'note';
    if (this.note.className !== className) this.note.className = className;
    this.texts.bind(this.note, text);
  }

  private act({ detail }: MouseEvent): void {
    // The second click of a double click would undo the first: adding turns the button into removing.
    if (detail > 1 || this.shown === null || this.action === null) return;
    this.onAct({ type: this.action, technology: this.shown });
  }

  /** Writes what never changes about `technology`. */
  private describe(technology: Technology): void {
    this.shown = technology;
    const { cost, ticks } = TECHNOLOGIES[technology];
    this.picture.innerHTML = iconSvg(technologyIcon(technology));
    this.texts.bind(this.name, (m) => m.technology.names[technology]);
    this.texts.bind(this.about, (m) => m.technology.about[technology]);
    const lines = effectLines(technology);
    this.effects.forEach((row, i) => {
      row.hidden = i >= lines.length;
      this.texts.bind(row, lines[i] ?? (() => ''));
    });
    for (const [kind, price] of this.prices) {
      price.hidden = cost[kind] === 0;
      price.innerHTML = iconSvg(RESOURCE_ICONS[kind]) + cost[kind];
    }
    this.texts.bind(this.time, (m) => m.technology.time(ticks / TICKS_PER_SECOND));
  }
}
