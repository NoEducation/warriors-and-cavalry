// The technology tree in a modal dialog: both paths with every technology and its state, and the details of the
// selected one. The game goes on behind it; the browser keeps the keyboard inside.
import type { TextScope } from '../i18n/text-scope';
import type { EconomyView } from '../sim/economy';
import type { ResearchView } from '../sim/research';
import { RESOURCE_KINDS, type ResourceKind } from '../sim/resource-kind';
import { TECHNOLOGIES, TECHNOLOGY_LIST, type Technology, type TechnologyPath } from '../sim/technology';
import { iconSvg, RESOURCE_ICONS } from './icons';
import { TechnologyDetail } from './technology-detail';
import { TechnologyNode } from './technology-node';
import { researchPercent, technologyState } from './technology-text';

const PATHS: readonly TechnologyPath[] = ['economy', 'war'];

export class TechnologyDialog {
  private readonly dialog: HTMLDialogElement;
  private readonly nodes = new Map<Technology, TechnologyNode>();
  private readonly stores = new Map<ResourceKind, HTMLSpanElement>();
  private readonly detail: TechnologyDetail;
  private selected: Technology = TECHNOLOGY_LIST[0];

  /** Builds the closed dialog inside `parent`, words bound in `texts`; `onStart` runs to research a technology. */
  public constructor(parent: HTMLElement, texts: TextScope, onStart: (technology: Technology) => void) {
    const dialog = (this.dialog = parent.appendChild(document.createElement('dialog')));
    dialog.className = 'panel technology-dialog';
    dialog.setAttribute('aria-labelledby', 'technology-title');
    dialog.setAttribute('closedby', 'any');
    this.addHeader(dialog, texts);
    const body = dialog.appendChild(document.createElement('div'));
    body.className = 'body';
    const tree = body.appendChild(document.createElement('div'));
    tree.className = 'tree';
    for (const path of PATHS) this.addPath(tree, texts, path);
    this.detail = new TechnologyDetail(body, texts, () => onStart(this.selected));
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
    this.selected = research.current ?? next ?? this.selected;
    this.dialog.showModal();
    this.nodes.get(this.selected)?.button.focus();
  }

  /** Closes the tree. */
  public close(): void {
    this.dialog.close();
  }

  /** Shows `research` and the stores in `economy`. Call every frame while open: the DOM changes only when they do. */
  public update(research: ResearchView, economy: EconomyView): void {
    const percent = researchPercent(research);
    for (const [technology, node] of this.nodes) {
      const state = technologyState(research, technology);
      node.update(state, state === 'current' ? percent : 0, technology === this.selected);
    }
    for (const [kind, store] of this.stores) {
      const amount = String(economy.amount(kind));
      if (store.textContent !== amount) store.textContent = amount;
    }
    this.detail.update(this.selected, research, economy);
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

  private addPath(tree: HTMLElement, texts: TextScope, path: TechnologyPath): void {
    const section = tree.appendChild(document.createElement('section'));
    section.className = `path ${path}`;
    texts.bind(section.appendChild(document.createElement('h2')), (m) => m.technology.paths[path]);
    const grid = section.appendChild(document.createElement('div'));
    grid.className = 'grid';
    for (const technology of TECHNOLOGY_LIST) {
      if (TECHNOLOGIES[technology].path !== path) continue;
      this.nodes.set(technology, new TechnologyNode(grid, texts, technology, () => (this.selected = technology)));
    }
  }
}
