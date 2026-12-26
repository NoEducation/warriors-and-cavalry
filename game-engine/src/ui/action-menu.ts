// The small icon menu in the bottom-right corner: the technology tree, the army summary and Demolish.
import type { TextScope } from '../i18n/text-scope';
import type { OpeningView } from '../sim/opening';
import type { ResearchView } from '../sim/research';
import { ActionButton } from './action-button';
import { DEMOLISH_TOOL, keyLabel } from './build-tool';
import { TechnologyButton } from './technology-button';
import { toolAllowed } from './tool-allowed';

/** The key that opens the army summary as well; see `ArmyInput`. */
const ARMY_KEY = 'L';

/** What the menu's buttons do. */
export interface ActionMenuHandlers {
  readonly onTechnology: () => void;
  readonly onArmy: () => void;
  readonly onDemolish: () => void;
}

export class ActionMenu {
  private readonly technology: TechnologyButton;
  private readonly army: ActionButton;
  private readonly demolish: ActionButton;

  /** Builds the menu inside `parent`, its words bound in `texts`. Create once at setup. */
  public constructor(parent: HTMLElement, texts: TextScope, handlers: ActionMenuHandlers) {
    const root = parent.appendChild(document.createElement('div'));
    root.className = 'action-menu panel';
    root.setAttribute('role', 'toolbar');
    texts.bindAttribute(root, 'aria-label', (m) => m.actions.menu);
    this.technology = new TechnologyButton(root, texts, handlers.onTechnology);
    this.army = new ActionButton(root, texts, {
      icon: 'soldier',
      name: (m) => m.actions.army.title,
      hint: (m) => m.actions.armyHint,
      key: ARMY_KEY,
      onClick: handlers.onArmy,
    });
    this.demolish = new ActionButton(root, texts, {
      icon: DEMOLISH_TOOL.icon,
      name: DEMOLISH_TOOL.label,
      hint: (m) => m.actions.demolishHint,
      key: keyLabel(DEMOLISH_TOOL.key),
      onClick: handlers.onDemolish,
    });
  }

  /** Shows whether Demolish is the chosen tool. */
  public setDemolishing(demolishing: boolean): void {
    this.demolish.setActive(demolishing);
  }

  /** Shows whether the army summary is open. */
  public setArmyOpen(open: boolean): void {
    this.army.setActive(open);
  }

  /** Shows how `research` stands and disables Demolish while `opening` does not allow it. Cheap; call every frame. */
  public update(opening: OpeningView | null, research: ResearchView | null): void {
    this.technology.update(research);
    const locked = !toolAllowed(DEMOLISH_TOOL.tool, opening, research);
    if (this.demolish.element.disabled !== locked) this.demolish.element.disabled = locked;
  }
}
