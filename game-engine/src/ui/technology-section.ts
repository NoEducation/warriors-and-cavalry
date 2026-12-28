// One path of the technology tree in the dialog: its tab, and the panel with its technologies.
import type { TextScope } from '../i18n/text-scope';
import type { ResearchView } from '../sim/research';
import { TECHNOLOGIES, TECHNOLOGY_LIST, type Technology, type TechnologyPath } from '../sim/technology';
import { iconSvg, type IconName } from './icons';
import { TechnologyNode } from './technology-node';
import { researchPercent, technologyState } from './technology-text';

const PATH_ICONS: Readonly<Record<TechnologyPath, IconName>> = Object.freeze({ economy: 'industry', war: 'knight', army: 'soldier', defence: 'castle' });

export class TechnologySection {
  /** The path's tab in the tab list. */
  public readonly tab: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly count: HTMLSpanElement;
  private readonly nodes = new Map<Technology, TechnologyNode>();

  /** Builds the tab in `tabs` and the hidden panel in `panels`, words bound in `texts`; `onSelect` runs when a technology is picked. */
  public constructor(tabs: HTMLElement, panels: HTMLElement, texts: TextScope, public readonly path: TechnologyPath, onSelect: (technology: Technology) => void) {
    const tab = (this.tab = tabs.appendChild(document.createElement('button')));
    tab.type = 'button';
    tab.id = `technology-tab-${path}`;
    tab.className = 'tab';
    tab.setAttribute('role', 'tab');
    const icon = tab.appendChild(document.createElement('span'));
    icon.innerHTML = iconSvg(PATH_ICONS[path]);
    texts.bind(tab.appendChild(document.createElement('span')), (m) => m.technology.paths[path]);
    this.count = tab.appendChild(document.createElement('span'));
    this.count.className = 'count';
    const panel = (this.panel = panels.appendChild(document.createElement('div')));
    panel.className = 'grid';
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    // Row by row, so the Tab key follows what the eye reads.
    const place = (id: Technology): number => 10 * TECHNOLOGIES[id].row + TECHNOLOGIES[id].column;
    const own = TECHNOLOGY_LIST.filter((id) => TECHNOLOGIES[id].path === path).sort((a, b) => place(a) - place(b));
    for (const technology of own) {
      this.nodes.set(technology, new TechnologyNode(panel, texts, technology, () => onSelect(technology)));
    }
  }

  /** The technology to show first: the one being researched, else the first that can be started, else the first of all. */
  public suggested(research: ResearchView): Technology {
    const own = [...this.nodes.keys()];
    return own.find((id) => id === research.current) ?? own.find((id) => technologyState(research, id) === 'available') ?? own[0];
  }

  /** Shows or hides the panel and marks the tab, the only one of the list the Tab key stops at while open. */
  public setOpen(open: boolean): void {
    this.panel.hidden = !open;
    this.tab.setAttribute('aria-selected', String(open));
    this.tab.tabIndex = open ? 0 : -1;
  }

  /** Moves the keyboard to `technology` of this path. */
  public focus(technology: Technology): void {
    this.nodes.get(technology)?.button.focus();
  }

  /** Shows each technology's state in `research` and which is `selected`. Cheap to call every frame. */
  public update(research: ResearchView, selected: Technology): void {
    let finished = 0;
    for (const [technology, node] of this.nodes) {
      const state = technologyState(research, technology);
      if (state === 'finished') finished++;
      node.update(state, state === 'current' ? researchPercent(research) : 0, research.queue.indexOf(technology) + 1, technology === selected);
    }
    const count = `${finished}/${this.nodes.size}`;
    if (this.count.textContent !== count) this.count.textContent = count;
  }
}
