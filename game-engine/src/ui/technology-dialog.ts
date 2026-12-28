// The technology tree in a modal dialog: a tab for each path with its technologies, the details of the selected one, and the research queue. The game goes on behind it; the browser keeps the keyboard inside.
import type { TextScope } from '../i18n/text-scope';
import type { EconomyView } from '../sim/economy';
import type { ResearchView } from '../sim/research';
import { RESOURCE_KINDS, type ResourceKind } from '../sim/resource-kind';
import { TECHNOLOGIES, TECHNOLOGY_LIST, TECHNOLOGY_PATHS, type Technology } from '../sim/technology';
import type { ResearchCommand } from '../sim/world-command';
import { iconSvg, RESOURCE_ICONS } from './icons';
import { TechnologyDetail } from './technology-detail';
import { TechnologyQueue } from './technology-queue';
import { TechnologySection } from './technology-section';
import { awaitsKeep, technologyState } from './technology-text';

export class TechnologyDialog {
  private readonly dialog: HTMLDialogElement;
  private readonly sections: readonly TechnologySection[];
  private research: ResearchView | null = null;
  private readonly stores = new Map<ResourceKind, HTMLSpanElement>();
  private readonly notice: HTMLParagraphElement;
  private readonly detail: TechnologyDetail;
  private readonly queue: TechnologyQueue;
  private selected: Technology = TECHNOLOGY_LIST[0];

  /** Builds the closed dialog inside `parent`, words bound in `texts`; `onAct` runs to research a technology, queue it or take it out of the queue. */
  public constructor(parent: HTMLElement, texts: TextScope, onAct: (command: ResearchCommand) => void) {
    const dialog = (this.dialog = parent.appendChild(document.createElement('dialog')));
    dialog.className = 'panel technology-dialog';
    dialog.setAttribute('aria-labelledby', 'technology-title');
    dialog.setAttribute('closedby', 'any');
    this.addHeader(dialog, texts);
    this.notice = dialog.appendChild(document.createElement('p'));
    this.notice.className = 'notice';
    texts.bind(this.notice, (m) => m.panel.upgradeUnlocks);
    const tabs = dialog.appendChild(document.createElement('div'));
    tabs.className = 'tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-labelledby', 'technology-title');
    const body = dialog.appendChild(document.createElement('div'));
    body.className = 'body';
    const tree = body.appendChild(document.createElement('div'));
    tree.className = 'tree';
    this.sections = TECHNOLOGY_PATHS.map((path) => new TechnologySection(tabs, tree, texts, path, (technology) => (this.selected = technology)));
    for (const section of this.sections) section.tab.addEventListener('click', () => this.openSection(section));
    tabs.addEventListener('keydown', (event) => this.moveTab(event));
    this.detail = new TechnologyDetail(body, texts, onAct);
    this.queue = new TechnologyQueue(dialog, texts, (technology) => this.reveal(technology));
    if (!('closedBy' in (dialog as object))) dialog.addEventListener('click', (event) => this.closeOutside(event));
    // Keys stay in the dialog: they must not build, pan the camera or open the game menu behind it.
    dialog.addEventListener('keydown', (event) => {
      event.stopPropagation();
      const { code, repeat, ctrlKey, metaKey, altKey } = event;
      if (code === 'KeyU' && !repeat && !ctrlKey && !metaKey && !altKey) this.close();
    });
  }

  /** True while the tree is shown. */
  public get open(): boolean {
    return this.dialog.open;
  }

  /** Opens the tree on the technology being researched, else on the first that can be started. */
  public show(research: ResearchView): void {
    if (this.open) return;
    const next = TECHNOLOGY_LIST.find((id) => technologyState(research, id) === 'available');
    this.research = research;
    this.selected = research.current ?? next ?? this.selected;
    const section = this.reveal(this.selected);
    this.dialog.showModal();
    section.focus(this.selected);
  }

  /** Closes the tree. */
  public close(): void {
    this.dialog.close();
  }

  /** Shows `research` and the stores in `economy`. Call every frame while open: the DOM changes only when they do. */
  public update(research: ResearchView, economy: EconomyView): void {
    this.research = research;
    const waiting = awaitsKeep(research);
    if (this.notice.hidden === waiting) this.notice.hidden = !waiting;
    for (const section of this.sections) section.update(research, this.selected);
    for (const [kind, store] of this.stores) {
      const amount = String(economy.amount(kind));
      if (store.textContent !== amount) store.textContent = amount;
    }
    this.detail.update(this.selected, research, economy);
    this.queue.update(research, economy);
  }

  /** Closes on a click beside the dialog's box, for browsers without `closedby`. */
  private closeOutside({ target, clientX, clientY }: MouseEvent): void {
    if (target !== this.dialog) return;
    const { left, right, top, bottom } = this.dialog.getBoundingClientRect();
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) this.close();
  }

  private addHeader(dialog: HTMLElement, texts: TextScope): void {
    const header = dialog.appendChild(document.createElement('header'));
    const title = header.appendChild(document.createElement('h1'));
    title.id = 'technology-title';
    texts.bind(title, (m) => m.technology.title);
    const stores = header.appendChild(document.createElement('div'));
    stores.className = 'stores';
    for (const kind of RESOURCE_KINDS) {
      const store = stores.appendChild(document.createElement('span'));
      store.innerHTML = iconSvg(RESOURCE_ICONS[kind]);
      texts.bindAttribute(store, 'title', (m) => m.names.resources[kind]);
      this.stores.set(kind, store.appendChild(document.createElement('span')));
    }
    const close = header.appendChild(document.createElement('button'));
    close.type = 'button';
    close.className = 'close';
    close.textContent = '✕';
    texts.bindAttribute(close, 'aria-label', (m) => m.technology.close);
    close.addEventListener('click', () => this.close());
  }

  /** Selects `technology` and opens its path, which is returned. */
  private reveal(technology: Technology): TechnologySection {
    this.selected = technology;
    const section = this.sections.find(({ path }) => path === TECHNOLOGIES[technology].path)!;
    for (const each of this.sections) each.setOpen(each === section);
    return section;
  }

  /** Shows `section` alone and the details of the technology it suggests. */
  private openSection(section: TechnologySection): void {
    for (const each of this.sections) each.setOpen(each === section);
    if (this.research) this.selected = section.suggested(this.research);
  }

  /** Left, Right, Home and End move between the tabs, opening each. */
  private moveTab(event: KeyboardEvent): void {
    const count = this.sections.length;
    const at = this.sections.findIndex(({ tab }) => tab === event.target);
    const to = { ArrowLeft: at + count - 1, ArrowRight: at + 1, Home: 0, End: count - 1 }[event.key];
    if (at < 0 || to === undefined) return;
    event.preventDefault();
    const section = this.sections[to % count];
    this.openSection(section);
    section.tab.focus();
  }
}
