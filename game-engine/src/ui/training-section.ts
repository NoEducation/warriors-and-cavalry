// The Barracks part of the building panel: a button per soldier kind with its picture and cost, the training queue
// and the soldier count.
import type { SoldierSummary } from '../sim/army';
import type { EconomyView } from '../sim/economy';
import type { TrainingQueueView } from '../sim/training';
import { UNIT_KIND_LIST, type UnitKind, UNIT_KINDS } from '../sim/unit-kind';
import { iconSvg, UNIT_ICONS } from './icons';
import { soldierCountText, trainButtonText } from './raid-text';
import type { TextScope } from '../i18n/text-scope';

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

  /** Builds the hidden section inside `parent`, its words bound in `texts`; `onTrain` runs when a soldier button is clicked. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    onTrain: (kind: UnitKind) => void,
  ) {
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = 'training';
    this.root.hidden = true;
    for (const kind of UNIT_KIND_LIST) {
      const button = this.root.appendChild(document.createElement('button'));
      button.type = 'button';
      button.className = 'train';
      button.innerHTML = `<span class="portrait">${iconSvg(UNIT_ICONS[kind])}</span>`;
      texts.bind(button.appendChild(document.createElement('span')), trainButtonText(kind));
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
    const full = soldiers.count + queue.entries.length >= soldiers.room;
    for (const [kind, button] of this.buttons) button.classList.toggle('unaffordable', full || !economy.canAfford(UNIT_KINDS[kind].cost));
    const front = queue.entries[0]?.kind;
    const percent = front === undefined ? 0 : Math.floor((100 * queue.progress) / UNIT_KINDS[front].trainTicks);
    const waiting = queue.entries.length - 1;
    this.texts.bind(this.queueLine, (m) => {
      const training = front === undefined ? m.panel.nobodyTraining : m.panel.training(m.names.units[front], percent);
      return waiting > 0 ? training + m.panel.waiting(waiting) : training;
    });
    const count = soldierCountText(soldiers);
    this.texts.bind(this.soldierLine, (m) => m.panel.soldiers(count));
  }
}
