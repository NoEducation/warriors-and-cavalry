// The small panel in the bottom-right corner while soldiers are selected: how many, and how many of each kind.
import type { TextScope } from '../i18n/text-scope';
import type { UnitKind } from '../sim/unit-kind';
import { iconSvg, UNIT_ICONS } from './icons';

/** How many selected soldiers are of `kind`. */
export interface SelectedCount {
  readonly kind: UnitKind;
  readonly count: number;
}

export class SelectionSummary {
  private readonly root: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly rows: HTMLDivElement;
  /** The counts the panel shows now; it is rebuilt only when they change. */
  private shown = '';

  /** Builds the hidden panel inside `parent`, its words bound in `texts`. Create once at setup. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
  ) {
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = 'selection-summary panel';
    this.root.hidden = true;
    this.title = this.root.appendChild(document.createElement('div'));
    this.title.className = 'title';
    this.rows = this.root.appendChild(document.createElement('div'));
    this.rows.className = 'rows';
  }

  /**
   * Shows `counts` (kinds in display order, none of them 0), or hides the panel when empty. Cheap to call every
   * frame: the DOM changes only when the counts do.
   */
  public update(counts: readonly SelectedCount[]): void {
    const shown = counts.map((c) => `${c.kind}:${c.count}`).join(',');
    if (shown === this.shown) return;
    this.shown = shown;
    this.root.hidden = counts.length === 0;
    for (const row of [...this.rows.children]) {
      this.texts.unbind(row.lastElementChild ?? row);
      row.remove();
    }
    const total = counts.reduce((sum, c) => sum + c.count, 0);
    this.texts.bind(this.title, (m) => m.panel.selected(total));
    for (const { kind, count } of counts) {
      const row = this.rows.appendChild(document.createElement('div'));
      row.className = 'row';
      row.innerHTML = `<span class="portrait">${iconSvg(UNIT_ICONS[kind])}</span>`;
      const label = row.appendChild(document.createElement('span'));
      label.className = 'count';
      this.texts.bind(label, (m) => m.panel.selectedKind(m.names.units[kind], count));
    }
  }
}
