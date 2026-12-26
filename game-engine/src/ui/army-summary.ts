// The army summary above the action menu: the soldier count and, for each kind, how many there are, their health and
// how many are in training.
import type { TextScope } from '../i18n/text-scope';
import type { SoldierSummary } from '../sim/army';
import { UNIT_KIND_LIST, type UnitKind } from '../sim/unit-kind';
import { showGauge } from './building-gauge';
import { iconSvg, UNIT_ICONS } from './icons';
import { soldierCountText } from './raid-text';

/** The living and queued soldiers of one kind. */
export interface ArmyLine {
  readonly kind: UnitKind;
  readonly count: number;
  readonly training: number;
  /** The hit points of all of them together, and what they are at full health. */
  readonly hitPoints: number;
  readonly maxHitPoints: number;
}

/** One kind's row; built once and hidden while the player has none, so that rows never jump about. */
interface ArmyRow {
  readonly root: HTMLDivElement;
  readonly count: HTMLSpanElement;
  readonly training: HTMLSpanElement;
  readonly health: HTMLDivElement;
}

export class ArmySummary {
  private readonly root: HTMLElement;
  private readonly total: HTMLDivElement;
  private readonly empty: HTMLParagraphElement;
  private readonly rows = new Map<UnitKind, ArmyRow>();

  /** Builds the hidden panel inside `parent`, its words bound in `texts`; `onClose` runs for its close button. */
  public constructor(parent: HTMLElement, private readonly texts: TextScope, onClose: () => void) {
    this.root = parent.appendChild(document.createElement('section'));
    this.root.className = 'army-summary panel';
    this.root.hidden = true;
    texts.bindAttribute(this.root, 'aria-label', (m) => m.actions.army.title);
    const title = this.root.appendChild(document.createElement('div'));
    title.className = 'title';
    texts.bind(title.appendChild(document.createElement('span')), (m) => m.actions.army.title);
    const close = title.appendChild(document.createElement('button'));
    close.type = 'button';
    close.className = 'close';
    close.textContent = '✕';
    texts.bindAttribute(close, 'aria-label', (m) => m.actions.army.close);
    close.addEventListener('click', onClose);
    this.total = this.root.appendChild(document.createElement('div'));
    for (const kind of UNIT_KIND_LIST) this.rows.set(kind, this.addRow(kind));
    this.empty = this.root.appendChild(document.createElement('p'));
    texts.bind(this.empty, (m) => m.actions.army.empty);
  }

  /** True while the panel is shown. */
  public get open(): boolean {
    return !this.root.hidden;
  }

  /** Shows or hides the panel; call `update` before showing it. */
  public setOpen(open: boolean): void {
    this.root.hidden = !open;
  }

  /** Shows `lines`, one for each kind the player has or trains, and the count `soldiers`. Cheap; call every frame while open. */
  public update(lines: readonly ArmyLine[], soldiers: SoldierSummary): void {
    const count = soldierCountText(soldiers);
    this.texts.bind(this.total, (m) => m.panel.soldiers(count));
    showGauge(this.total, { type: 'capacity', value: soldiers.count, max: soldiers.room });
    this.empty.hidden = lines.length > 0;
    for (const [kind, row] of this.rows) {
      const line = lines.find((each) => each.kind === kind);
      row.root.hidden = line === undefined;
      if (line) this.showLine(row, line);
    }
  }

  private showLine(row: ArmyRow, { count, training, hitPoints, maxHitPoints }: ArmyLine): void {
    this.texts.bind(row.count, (m) => m.actions.army.count(count));
    row.training.hidden = training === 0;
    this.texts.bind(row.training, (m) => m.actions.army.inTraining(training));
    row.health.hidden = count === 0;
    if (count === 0) return;
    // Rounded up, so that soldiers barely alive never read as 0%.
    const percent = Math.ceil((100 * hitPoints) / maxHitPoints);
    this.texts.bind(row.health, (m) => m.actions.army.health(percent));
    showGauge(row.health, { type: 'health', value: hitPoints, max: maxHitPoints });
  }

  private addRow(kind: UnitKind): ArmyRow {
    const root = this.root.appendChild(document.createElement('div'));
    root.className = 'row';
    root.innerHTML = iconSvg(UNIT_ICONS[kind]);
    const words = root.appendChild(document.createElement('div'));
    words.className = 'words';
    const addSpan = (className: string): HTMLSpanElement => {
      const span = words.appendChild(document.createElement('span'));
      span.className = className;
      return span;
    };
    this.texts.bind(addSpan('name'), (m) => m.names.units[kind]);
    const training = addSpan('training-count');
    const count = addSpan('count');
    return { root, count, training, health: root.appendChild(document.createElement('div')) };
  }
}
