// The strip under the technology tree: the technology under way and those lined up after it, in places of a fixed size.
// A click only shows a technology, so nothing is lost when the queue moves up under the cursor.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { EconomyView } from '../sim/economy';
import type { ResearchView } from '../sim/research';
import { RESEARCH_QUEUE_LIMIT } from '../sim/research-queue';
import { TECHNOLOGIES, type Technology } from '../sim/technology';
import { iconSvg } from './icons';
import { technologyIcon } from './technology-icons';
import { researchPercent } from './technology-text';

/** One place of the strip. */
interface QueuePlace {
  readonly button: HTMLButtonElement;
  readonly picture: HTMLSpanElement;
  readonly name: HTMLSpanElement;
  technology: Technology | null;
}

export class TechnologyQueue {
  private readonly status: HTMLParagraphElement;
  private readonly progress: HTMLProgressElement;
  private readonly places: readonly QueuePlace[];

  /** Builds the strip in `parent`, words bound in `texts`; `onSelect` runs when a technology in it is clicked. */
  public constructor(parent: HTMLElement, private readonly texts: TextScope, private readonly onSelect: (technology: Technology) => void) {
    const root = parent.appendChild(document.createElement('section'));
    root.className = 'queue';
    const words = root.appendChild(document.createElement('div'));
    words.className = 'queue-words';
    texts.bind(words.appendChild(document.createElement('h2')), (m) => m.technology.queue.title);
    this.status = words.appendChild(document.createElement('p'));
    const list = root.appendChild(document.createElement('ol'));
    this.places = Array.from({ length: RESEARCH_QUEUE_LIMIT + 1 }, (_, index) => this.addPlace(list, index));
    this.progress = this.places[0].button.appendChild(document.createElement('progress'));
    this.progress.max = 100;
    texts.bindAttribute(this.progress, 'aria-label', (m) => m.technology.progress);
  }

  /** Shows what is under way and queued in `research`, and what the next one waits for in `economy`. Cheap to call every frame. */
  public update(research: ResearchView, economy: EconomyView): void {
    this.places.forEach((place, i) => this.fill(place, i === 0 ? research.current : research.queue[i - 1] ?? null, i));
    const percent = researchPercent(research);
    if (this.progress.value !== percent) this.progress.value = percent;
    this.texts.bind(this.status, statusText(research, economy));
  }

  private addPlace(list: HTMLElement, index: number): QueuePlace {
    const button = list.appendChild(document.createElement('li')).appendChild(document.createElement('button'));
    button.type = 'button';
    button.className = index === 0 ? 'place now' : 'place';
    button.disabled = true;
    const number = button.appendChild(document.createElement('span'));
    number.className = 'number';
    number.textContent = index === 0 ? '▶' : String(index);
    number.setAttribute('aria-hidden', 'true');
    const picture = button.appendChild(document.createElement('span'));
    picture.className = 'picture';
    const name = button.appendChild(document.createElement('span'));
    name.className = 'name';
    const place: QueuePlace = { button, picture, name, technology: null };
    button.addEventListener('click', () => { if (place.technology !== null) this.onSelect(place.technology); });
    this.label(place, index);
    return place;
  }

  private fill(place: QueuePlace, technology: Technology | null, index: number): void {
    if (technology === place.technology) return;
    place.technology = technology;
    place.button.disabled = technology === null;
    place.picture.innerHTML = technology === null ? '' : iconSvg(technologyIcon(technology));
    this.label(place, index);
  }

  /** Names the place: on it, in its tooltip and for screen readers. */
  private label({ button, name, technology }: QueuePlace, index: number): void {
    this.texts.bind(name, (m) => (technology === null ? '' : m.technology.names[technology]));
    const words: TextPick = (m) => {
      if (technology === null) return m.technology.queue.freePlace;
      const where = index === 0 ? m.technology.states.current : m.technology.queue.place(index);
      return `${m.technology.names[technology]} · ${where}`;
    };
    this.texts.bindAttribute(button, 'title', words);
    this.texts.bindAttribute(button, 'aria-label', words);
  }
}

/** The line beside the places: what is under way, why the next one waits, or what the queue is for. */
function statusText(research: ResearchView, economy: EconomyView): TextPick {
  const { current, open, queue: [next] } = research;
  const percent = researchPercent(research);
  if (!open && (current !== null || next !== undefined)) return (m) => m.technology.paused;
  if (current !== null) return (m) => m.technology.underwayWith(m.technology.names[current], percent);
  if (next === undefined) return (m) => m.technology.queue.empty;
  const missing = economy.missing(TECHNOLOGIES[next].cost);
  return (m) => (missing === null ? m.technology.names[next] : m.technology.queue.waits(m.technology.names[next], m.failures.notEnough[missing]));
}
