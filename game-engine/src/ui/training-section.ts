// The Barracks part of the building panel: a card per soldier kind, whom the soldier pointed at
// beats, what is in training, the queue and the soldier
// count. Every part keeps its size whatever the queue holds, so a card never moves from under the cursor.
import type { SoldierSummary } from '../sim/army';
import { COMBAT_CONFIG } from '../sim/combat-config';
import type { EconomyView } from '../sim/economy';
import type { TrainingQueueView } from '../sim/training';
import { ObjectKind } from '../sim/object-kind';
import { trainedAt, UNIT_KIND_LIST, type UnitKind, UNIT_KINDS } from '../sim/unit-kind';
import { showGauge } from './building-gauge';
import { MatchupBox } from './matchup-box';
import { soldierCountText } from './raid-text';
import { RecruitQueue } from './recruit-queue';
import { SoldierCard } from './soldier-card';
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

export class TrainingSection {
  private readonly root: HTMLDivElement;
  private readonly cards: readonly SoldierCard[];
  private readonly matchups: MatchupBox;
  private readonly status: HTMLDivElement;
  private readonly recruits: RecruitQueue;
  private readonly soldierLine: HTMLDivElement;

  /**
   * Builds the hidden section inside `parent`, its words bound in `texts`; `onTrain` runs when a soldier's card is
   * clicked, `onCancel` when a queued recruit is.
   */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    onTrain: (kind: UnitKind) => void,
    onCancel: (entryId: number) => void,
  ) {
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = 'training';
    this.root.hidden = true;
    const grid = this.root.appendChild(document.createElement('div'));
    grid.className = 'soldier-cards';
    this.cards = UNIT_KIND_LIST.map((kind) => new SoldierCard(grid, texts, kind, onTrain, (each) => this.matchups.show(each)));
    this.matchups = new MatchupBox(this.root, texts);
    this.status = this.root.appendChild(document.createElement('div'));
    this.status.className = 'queue-status';
    this.recruits = new RecruitQueue(this.root, texts, onCancel);
    this.soldierLine = this.root.appendChild(document.createElement('div'));
  }

  /**
   * Shows `view`, or hides the section for null: cards dimmed when the soldier cannot be paid or there is no room,
   * the queue with the front soldier's progress, and the soldier count. Cheap to call every frame.
   */
  public update(view: TrainingView | null): void {
    this.root.hidden = view === null;
    if (!view) return;
    const { queue, soldiers, economy } = view;
    const full = queue.entries.length >= COMBAT_CONFIG.queueLimit || soldiers.count + view.queued >= soldiers.room;
    this.matchups.setShown(view.building === ObjectKind.Barracks);
    const front = queue.entries[0]?.kind;
    const percent = front === undefined ? 0 : Math.min(100, Math.floor((100 * queue.progress) / queue.needed));
    for (const card of this.cards) {
      const kind = card.unitKind;
      card.update({
        shown: trainedAt(kind) === view.building,
        locked: !view.canTrain(kind),
        available: !full && economy.canAfford(UNIT_KINDS[kind].cost),
        queued: queue.entries.filter((entry) => entry.kind === kind).length,
        progress: kind === front ? percent : null,
      });
    }
    this.showStatus(view, front, percent);
    this.recruits.update(queue, percent);
    showGauge(this.soldierLine, { type: 'capacity', value: soldiers.count, max: soldiers.room });
    const count = soldierCountText(soldiers);
    this.texts.bind(this.soldierLine, (m) => m.panel.soldiers(count));
  }

  /** The line over the queue: who is in training and how many wait. */
  private showStatus(view: TrainingView, front: UnitKind | undefined, percent: number): void {
    const workshop = view.building === ObjectKind.SiegeWorkshop;
    const waiting = view.queue.entries.length - 1;
    this.texts.bind(this.status, (m) => {
      if (front === undefined) return workshop ? m.panel.workshopIdle : m.panel.nobodyTraining;
      const training = (workshop ? m.panel.assembling : m.panel.training)(m.names.units[front], percent);
      return waiting > 0 ? training + m.panel.waiting(waiting) : training;
    });
  }
}
