// The Barracks part of the building panel: a button per soldier kind with its picture and cost, the training queue
// and the soldier count.
import type { SoldierSummary } from '../sim/army';
import { COMBAT_CONFIG } from '../sim/combat-config';
import type { EconomyView } from '../sim/economy';
import type { TrainingEntry, TrainingQueueView } from '../sim/training';
import { ObjectKind } from '../sim/object-kind';
import { technologyUnlocking } from '../sim/technology';
import { trainedAt, UNIT_KIND_LIST, UnitKind, UNIT_KINDS } from '../sim/unit-kind';
import { showGauge } from './building-gauge';
import { iconSvg, RESOURCE_ICONS, UNIT_ICONS } from './icons';
import { COST_ORDER, soldierCountText, trainButtonText } from './raid-text';
import type { TextScope } from '../i18n/text-scope';

/** What the training section shows of its Barracks. */
export interface TrainingView {
  readonly queued: number;
  readonly building: ObjectKind;
  readonly queue: TrainingQueueView;
  readonly soldiers: SoldierSummary;
  readonly economy: EconomyView;
  /** Whether the realm has the technology a soldier of `kind` needs. */
  readonly canTrain: (kind: UnitKind) => boolean;
}

/** A soldier's button, its price, and the technology it needs shown in the price's place. */
interface TrainButton {
  readonly button: HTMLButtonElement;
  readonly costs: HTMLSpanElement;
  readonly needed: HTMLSpanElement;
}

export class TrainingSection {
  private readonly root: HTMLDivElement;
  private readonly buttons = new Map<UnitKind, TrainButton>();
  private readonly queueLine: HTMLDivElement;
  private readonly progress: HTMLProgressElement;
  private readonly recruits: HTMLDivElement;
  private readonly cancelButtons = new Map<TrainingEntry, HTMLButtonElement>();
  private readonly soldierLine: HTMLDivElement;

  /** Builds the hidden section inside `parent`, its words bound in `texts`; `onTrain` runs when a soldier button is clicked. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    onTrain: (kind: UnitKind) => void,
    private readonly onCancel: (entryId: number) => void,
  ) {
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = 'training';
    this.root.hidden = true;
    for (const kind of UNIT_KIND_LIST) {
      const button = this.root.appendChild(document.createElement('button'));
      button.type = 'button';
      button.className = 'train';
      button.innerHTML = `<span class="portrait">${iconSvg(UNIT_ICONS[kind])}</span>`;
      texts.bindAttribute(button, 'aria-label', trainButtonText(kind));
      texts.bind(button.appendChild(document.createElement('strong')), (m) => m.names.units[kind]);
      const costs = button.appendChild(document.createElement('span'));
      costs.className = 'training-cost';
      for (const resource of COST_ORDER) {
        const amount = UNIT_KINDS[kind].cost[resource];
        if (!amount) continue;
        const price = costs.appendChild(document.createElement('span'));
        price.innerHTML = iconSvg(RESOURCE_ICONS[resource]) + amount;
        texts.bindAttribute(price, 'title', (m) => m.names.resources[resource]);
      }
      button.addEventListener('click', () => {
        button.blur();
        onTrain(kind);
      });
      if (kind === UnitKind.Catapult) texts.bindAttribute(button, 'title', m => m.panel.catapultTip);
      if (kind === UnitKind.BatteringRam) texts.bindAttribute(button, 'title', m => m.panel.ramTip);
      const needed = button.appendChild(document.createElement('span'));
      needed.className = 'needed';
      const technology = technologyUnlocking(kind);
      if (technology !== null) texts.bind(needed, (m) => m.technology.lockedUnit(m.technology.names[technology]));
      this.buttons.set(kind, { button, costs, needed });
    }
    this.queueLine = this.root.appendChild(document.createElement('div'));
    this.queueLine.className = 'queue-status';
    this.progress = this.root.appendChild(document.createElement('progress'));
    this.progress.max = 100;
    texts.bindAttribute(this.progress, 'aria-label', (m) => m.panel.trainingProgress);
    this.recruits = this.root.appendChild(document.createElement('div'));
    this.recruits.className = 'recruits';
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
    const full = queue.entries.length >= COMBAT_CONFIG.queueLimit || soldiers.count + view.queued >= soldiers.room;
    const workshop = view.building === ObjectKind.SiegeWorkshop;
    for (const [kind, { button, costs, needed }] of this.buttons) {
      button.hidden = trainedAt(kind) !== view.building;
      const locked = !view.canTrain(kind);
      button.classList.toggle('locked', locked);
      costs.hidden = locked;
      needed.hidden = !locked;
      button.classList.toggle('unaffordable', !locked && (full || !economy.canAfford(UNIT_KINDS[kind].cost)));
    }
    const front = queue.entries[0]?.kind;
    const percent = front === undefined ? 0 : Math.floor((100 * queue.progress) / UNIT_KINDS[front].trainTicks);
    this.progress.hidden = this.recruits.hidden = front === undefined;
    if (this.progress.value !== percent) this.progress.value = percent;
    this.updateRecruits(queue);
    const waiting = queue.entries.length - 1;
    this.texts.bind(this.queueLine, (m) => {
      if (front === undefined) return workshop ? m.panel.workshopIdle : m.panel.nobodyTraining;
      const training = (workshop ? m.panel.assembling : m.panel.training)(m.names.units[front], percent);
      return waiting > 0 ? training + m.panel.waiting(waiting) : training;
    });
    showGauge(this.soldierLine, { type: 'capacity', value: soldiers.count, max: soldiers.room });
    const count = soldierCountText(soldiers);
    this.texts.bind(this.soldierLine, (m) => m.panel.soldiers(count));
  }

  private updateRecruits(queue: TrainingQueueView): void {
    for (const [entry, button] of this.cancelButtons) {
      if (queue.entries.includes(entry)) continue;
      this.texts.unbind(button);
      this.texts.unbind(button.lastElementChild!);
      button.remove();
      this.cancelButtons.delete(entry);
    }
    for (const entry of queue.entries) {
      if (this.cancelButtons.has(entry)) continue;
      const { id, kind } = entry;
      const button = this.recruits.appendChild(document.createElement('button'));
      button.type = 'button';
      button.innerHTML = iconSvg(UNIT_ICONS[kind]);
      this.texts.bind(button.appendChild(document.createElement('span')), (m) => m.panel.cancel);
      this.texts.bindAttribute(button, 'aria-label', (m) => m.panel.cancelRecruit(m.names.units[kind]));
      this.texts.bindAttribute(button, 'title', (m) => m.panel.cancelRecruit(m.names.units[kind]));
      button.addEventListener('click', () => this.onCancel(id));
      this.cancelButtons.set(entry, button);
    }
  }
}
