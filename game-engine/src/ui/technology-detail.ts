// The details of the technology selected in the tree: what it is, what it changes, its price, and the research button.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { EconomyView } from '../sim/economy';
import { TICKS_PER_SECOND } from '../sim/game-time';
import type { ResearchView } from '../sim/research';
import { RESOURCE_KINDS, type ResourceKind } from '../sim/resource-kind';
import { TECHNOLOGIES, type Technology } from '../sim/technology';
import { iconSvg, RESOURCE_ICONS } from './icons';
import { technologyIcon } from './technology-icons';
import { awaitsKeep, effectLines, researchPercent, technologyState } from './technology-text';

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
  private readonly start: HTMLButtonElement;
  private shown: Technology | null = null;

  /** Builds the details inside `parent`, words bound in `texts`; `onStart` runs when the research button is pressed. */
  public constructor(parent: HTMLElement, private readonly texts: TextScope, onStart: () => void) {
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
    this.start = root.appendChild(document.createElement('button'));
    this.start.type = 'button';
    this.start.className = 'primary';
    this.start.addEventListener('click', onStart);
  }

  /** Shows `technology` as it stands in `research`, payable or not from `economy`. Cheap to call every frame. */
  public update(technology: Technology, research: ResearchView, economy: EconomyView): void {
    if (technology !== this.shown) this.describe(technology);
    const { cost, needs } = TECHNOLOGIES[technology];
    const state = technologyState(research, technology);
    const done = state === 'finished' || state === 'current';
    for (const [kind, price] of this.prices) {
      const className = !done && economy.amount(kind) < cost[kind] ? 'short' : '';
      if (price.className !== className) price.className = className;
    }
    const missing = done ? null : economy.missing(cost);
    const percent = researchPercent(research);
    const button: TextPick = (m) =>
      state === 'finished' ? m.technology.states.finished : state === 'current' ? m.technology.underway(percent) : m.technology.start;
    const note: TextPick = (m) => {
      if (state === 'finished') return '';
      if (!research.open) return awaitsKeep(research) ? m.technology.needsKeep : m.technology.paused;
      if (state === 'current') return '';
      if (state === 'locked' && needs !== null) return m.technology.needs(m.technology.names[needs]);
      if (research.current !== null) return m.failures.reasons.ResearchBusy;
      return missing === null ? '' : m.failures.notEnough[missing];
    };
    const blocked = state !== 'available' || !research.open || research.current !== null || missing !== null;
    if (this.start.disabled !== blocked) this.start.disabled = blocked;
    this.texts.bind(this.start, button);
    this.texts.bind(this.note, note);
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
