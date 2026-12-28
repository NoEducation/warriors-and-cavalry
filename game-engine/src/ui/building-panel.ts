// HTML panel of an opened building: its picture and name, a line each for health, work, housing and storage, and for
// a Barracks the training buttons.
import { type ResourceAmounts, ResourceKind } from '../sim/resource-kind';
import type { ObjectKind } from '../sim/object-kind';
import type { UnitKind } from '../sim/unit-kind';
import { showGauge } from './building-gauge';
import { costText } from './cost-text';
import { BUILD_TOOLS } from './build-tool';
import { type BuildingInfoView, buildingInfoLines } from './building-text';
import { iconSvg } from './icons';
import { TrainingSection, type TrainingView } from './training-section';
import type { TextScope } from '../i18n/text-scope';

/** An upgrade of the Keep that can be built now: its price, whether it can be paid, and whether it is the gothic keep. */
export interface KeepUpgradeView {
  readonly cost: ResourceAmounts;
  readonly affordable: boolean;
  readonly gothic: boolean;
}

/** The Repair button of an own building: `cost` when it can be repaired now, null when it cannot. */
export interface RepairView {
  readonly cost: ResourceAmounts | null;
  readonly affordable: boolean;
  /** With no `cost`: true when only an enemy nearby prevents the repair, false when nothing is damaged. */
  readonly enemyNearby: boolean;
}

/** What the panel shows of its building; `training` is null for anything but a Barracks. */
export interface BuildingPanelView {
  readonly info: BuildingInfoView;
  /** The Keep's next upgrade, or null when there is none to build now. */
  readonly upgrade: KeepUpgradeView | null;
  /** Null for another player's building. */
  readonly repair: RepairView | null;
  readonly training: TrainingView | null;
}

export class BuildingPanel {
  private readonly root: HTMLDivElement;
  private readonly portrait: HTMLSpanElement;
  private readonly name: HTMLSpanElement;
  private readonly lines: HTMLDivElement;
  private readonly upgrade: HTMLButtonElement;
  private readonly repair: HTMLButtonElement;
  private readonly training: TrainingSection;
  /** The kind whose picture and name the title shows; null before the first `show`. */
  private shownKind: ObjectKind | null = null;

  /**
   * Builds the hidden panel inside `parent`, its words bound in `texts`; `onTrain` runs when a soldier button is
   * clicked, `onClose` on ✕, `onUpgrade` and `onRepair` on their buttons.
   */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    onTrain: (kind: UnitKind) => void,
    onCancel: (entryId: number) => void,
    onClose: () => void,
    onUpgrade: () => void,
    onRepair: () => void,
  ) {
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = 'panel building-panel';
    this.root.hidden = true;
    const title = this.root.appendChild(document.createElement('div'));
    title.className = 'title';
    this.portrait = title.appendChild(document.createElement('span'));
    this.portrait.className = 'portrait';
    this.name = title.appendChild(document.createElement('span'));
    this.name.className = 'name';
    const close = title.appendChild(document.createElement('button'));
    close.type = 'button';
    close.className = 'close';
    close.textContent = '✕';
    close.addEventListener('click', () => onClose());
    this.lines = this.root.appendChild(document.createElement('div'));
    this.lines.className = 'info';
    this.upgrade = this.addButton('upgrade', onUpgrade);
    this.repair = this.addButton('repair', onRepair);
    this.training = new TrainingSection(this.root, texts, onTrain, onCancel);
  }

  /** True while the panel is shown. */
  public get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Shows the panel titled for a building of `kind`. */
  public show(kind: ObjectKind): void {
    if (kind !== this.shownKind) {
      const icon = BUILD_TOOLS.find((e) => e.tool?.type === 'build' && e.tool.kind === kind)?.icon;
      this.portrait.innerHTML = icon ? iconSvg(icon) : '';
      this.texts.bind(this.name, (m) => m.names.objects[kind]);
      this.shownKind = kind;
    }
    this.root.hidden = false;
  }

  /** Hides the panel. */
  public hide(): void {
    this.root.hidden = true;
  }

  /** Shows `view`. Cheap to call every frame: the DOM changes only when the text does. */
  public update(view: BuildingPanelView): void {
    const lines = buildingInfoLines(view.info);
    while (this.lines.children.length > lines.length) {
      const last = this.lines.lastElementChild as HTMLElement;
      this.texts.unbind(last);
      last.remove();
    }
    while (this.lines.children.length < lines.length) this.lines.appendChild(document.createElement('div'));
    lines.forEach(({ text, gauge, unlocks, explains }, i) => {
      const row = this.lines.children[i] as HTMLElement;
      this.texts.bind(row, text);
      showGauge(row, gauge);
      row.classList.toggle('unlocks', unlocks === true);
      row.classList.toggle('explains', explains === true);
    });
    this.showUpgrade(view.upgrade);
    this.showRepair(view.repair);
    this.training.update(view.training);
  }

  private addButton(className: string, onClick: () => void): HTMLButtonElement {
    const button = this.root.appendChild(document.createElement('button'));
    button.type = 'button';
    button.className = className;
    button.hidden = true;
    button.addEventListener('click', onClick);
    return button;
  }

  /** The button stays on every own building, damaged or not, so nothing moves when one is hit or repaired. */
  private showRepair(repair: RepairView | null): void {
    this.repair.hidden = repair === null;
    this.repair.disabled = !repair?.cost || !repair.affordable;
    if (!repair) return;
    const { cost, enemyNearby } = repair;
    this.texts.bind(this.repair, (m) => cost ? m.panel.repair(costText(m, cost)) : enemyNearby ? m.panel.repairEnemyNearby : m.panel.goodRepair);
  }

  private showUpgrade(upgrade: KeepUpgradeView | null): void {
    this.upgrade.hidden = upgrade === null;
    this.upgrade.disabled = !upgrade?.affordable;
    if (!upgrade) return;
    const { cost, gothic } = upgrade;
    const [wood, stone, iron] = [cost[ResourceKind.Wood], cost[ResourceKind.Stone], cost[ResourceKind.Iron]];
    this.texts.bind(this.upgrade, (m) => gothic ? m.panel.upgradeGothic(wood, stone, iron) : m.panel.upgrade(wood, stone));
  }
}
