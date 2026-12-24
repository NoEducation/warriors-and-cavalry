// HTML panel of an opened building: its picture and name, a line each for health, work, housing and storage, and for
// a Barracks the training buttons.
import { KEEP_CONFIG } from '../sim/keep-config';
import { ResourceKind } from '../sim/resource-kind';
import type { ObjectKind } from '../sim/object-kind';
import type { UnitKind } from '../sim/unit-kind';
import type { ResearchView } from '../sim/research';
import { awaitsKeep, researchPercent } from './technology-text';
import { showGauge } from './building-gauge';
import { BUILD_TOOLS } from './build-tool';
import { type BuildingInfoView, buildingInfoLines } from './building-text';
import { iconSvg } from './icons';
import { TrainingSection, type TrainingView } from './training-section';
import type { TextScope } from '../i18n/text-scope';

/** What the panel shows of its building; `training` is null for anything but a Barracks. */
export interface BuildingPanelView {
  readonly info: BuildingInfoView;
  /** Whether the upgrade is affordable, or null when unavailable. */
  readonly upgrade: boolean | null;
  readonly training: TrainingView | null;
  /** The realm's research, on its own keep; nothing shown when left out. */
  readonly research?: ResearchView | null;
}

export class BuildingPanel {
  private readonly root: HTMLDivElement;
  private readonly portrait: HTMLSpanElement;
  private readonly name: HTMLSpanElement;
  private readonly lines: HTMLDivElement;
  private readonly upgrade: HTMLButtonElement;
  private readonly research: HTMLButtonElement;
  private readonly training: TrainingSection;
  /** The kind whose picture and name the title shows; null before the first `show`. */
  private shownKind: ObjectKind | null = null;

  /**
   * Builds the hidden panel inside `parent`, its words bound in `texts`; `onTrain` runs when a soldier button is
   * clicked, `onClose` on ✕, `onResearch` on the technology tree's button.
   */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    onTrain: (kind: UnitKind) => void,
    onCancel: (entryId: number) => void,
    onClose: () => void,
    onUpgrade: () => void,
    onResearch: () => void = () => {},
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
    this.upgrade = this.root.appendChild(document.createElement('button'));
    this.upgrade.type = 'button';
    this.upgrade.className = 'upgrade';
    this.upgrade.hidden = true;
    const { cost } = KEEP_CONFIG;
    texts.bind(this.upgrade, (m) => m.panel.upgrade(cost[ResourceKind.Wood], cost[ResourceKind.Stone]));
    this.upgrade.addEventListener('click', onUpgrade);
    this.research = this.root.appendChild(document.createElement('button'));
    this.research.type = 'button';
    this.research.className = 'research';
    this.research.hidden = true;
    this.research.addEventListener('click', onResearch);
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

  /** The technology tree's button, naming what is researched now. */
  private showResearch(research: ResearchView | null): void {
    this.research.hidden = research === null;
    if (!research) return;
    const { current } = research;
    const percent = researchPercent(research);
    this.texts.bind(this.research, (m) => current === null ? (awaitsKeep(research) ? m.technology.preview : m.technology.open) : m.technology.openBusy(m.technology.names[current], percent));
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
    lines.forEach(({ text, gauge, unlocks }, i) => {
      const row = this.lines.children[i] as HTMLElement;
      this.texts.bind(row, text);
      row.classList.toggle('unlocks', unlocks === true);
      showGauge(row, gauge);
    });
    this.upgrade.hidden = view.upgrade === null;
    this.upgrade.disabled = !view.upgrade;
    this.showResearch(view.research ?? null);
    this.training.update(view.training);
  }
}
