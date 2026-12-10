// The Barracks part of the building panel: a button per soldier kind with its picture and cost, the training queue
// and the soldier count.
import type { SoldierSummary } from '../sim/army';
import type { EconomyView } from '../sim/economy';
import type { TrainingQueueView } from '../sim/training';
import { UNIT_KIND_LIST, type UnitKind, UNIT_KINDS } from '../sim/unit-kind';
import { iconSvg, UNIT_ICONS } from './icons';
import { soldierCountText, trainButtonText } from './raid-text';
import { EN } from '../i18n/messages';

/** What the training section shows of its Barracks. */
export interface TrainingView {
  readonly queue: TrainingQueueView;
  readonly soldiers: SoldierSummary;
  readonly economy: EconomyView;
}

export class TrainingSection {
  private readonly root: HTMLDivElement;
  private readonly buttons = new Map<UnitKind, HTMLButtonElement>();
  private readonly queueLine: HTMLDivElement;
  private readonly soldierLine: HTMLDivElement;

  /** Builds the hidden section inside `parent`; `onTrain` runs when a soldier button is clicked. */
  public constructor(parent: HTMLElement, onTrain: (kind: UnitKind) => void) {
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = 'training';
    this.root.hidden = true;
    for (const kind of UNIT_KIND_LIST) {
      const button = this.root.appendChild(document.createElement('button'));
      button.type = 'button';
      button.className = 'train';
      button.innerHTML = `<span class="portrait">${iconSvg(UNIT_ICONS[kind])}</span>`;
      button.appendChild(document.createElement('span')).textContent = trainButtonText(kind);
      button.addEventListener('click', () => {
        button.blur();
        onTrain(kind);
      });
      this.buttons.set(kind, button);
    }
    this.queueLine = this.root.appendChild(document.createElement('div'));
    this.soldierLine = this.root.appendChild(document.createElement('div'));
  }

  /**
   * Shows `view`, or hides the section for null: buttons dimmed when the soldier cannot be paid or there is no room,
   * the queue with the front soldier's progress, and the soldier count. Cheap to call every frame.
   */
  public update(view: TrainingView | null): void {
    this.root.hidden = view === null;
    if (!view) return;
    const { queue, soldiers, economy } = view;
    const full = soldiers.count + queue.kinds.length >= soldiers.room;
    for (const [kind, button] of this.buttons) button.classList.toggle('unaffordable', full || !economy.canAfford(UNIT_KINDS[kind].cost));
    const front = queue.kinds[0];
    const training = front === undefined ? 'Nobody in training' : `Training ${EN.names.units[front]} ${Math.floor((100 * queue.progress) / UNIT_KINDS[front].trainTicks)}%`;
    const queued = queue.kinds.length > 1 ? ` · ${queue.kinds.length - 1} waiting` : '';
    setText(this.queueLine, training + queued);
    setText(this.soldierLine, `Soldiers ${soldierCountText(soldiers)}`);
  }
}

/** Sets `element`'s text only when it changed, so per-frame updates leave the DOM alone. */
export function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}
