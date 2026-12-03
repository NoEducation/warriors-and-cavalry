// The small panel above the build bar while a Gate, Stairs or Tower is chosen: which way it will face, buttons to turn
// it and to go back to the automatic facing.
import type { Facing } from '../sim/Facing';

/** What the facing panel shows: the facing the next building gets, and whether it is the automatic one. */
export interface FacingView {
  readonly facing: Facing;
  readonly auto: boolean;
}

const FACING_NAMES: Record<Facing, string> = { north: 'North', east: 'East', south: 'South', west: 'West' };

export class FacingPanel {
  private readonly root: HTMLDivElement;
  private readonly label: HTMLSpanElement;
  private readonly autoButton: HTMLButtonElement;
  /** The text the label shows now; the DOM changes only when it does. */
  private shown = '';

  /**
   * Builds the hidden panel inside `parent`; `onTurn(steps)` runs for the turn buttons (1 clockwise, -1
   * anticlockwise) and `onAuto` for the Auto button. Create once at setup.
   */
  public constructor(parent: HTMLElement, onTurn: (steps: number) => void, onAuto: () => void) {
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = 'facing-panel panel';
    this.root.hidden = true;
    this.addButton('⟲', 'Turn anticlockwise (Shift+R)', () => onTurn(-1));
    this.label = this.root.appendChild(document.createElement('span'));
    this.label.className = 'facing';
    this.addButton('⟳', 'Turn clockwise (R)', () => onTurn(1));
    this.autoButton = this.addButton('Auto', 'Face the way the walls beside it suggest', onAuto);
    const hint = this.root.appendChild(document.createElement('span'));
    hint.className = 'hint';
    hint.textContent = 'R';
  }

  /** Shows `view`, or hides the panel for null. Cheap to call every frame: the DOM changes only when the text does. */
  public update(view: FacingView | null): void {
    this.root.hidden = view === null;
    if (!view) return;
    const text = `Facing ${FACING_NAMES[view.facing]}${view.auto ? ' (auto)' : ''}`;
    if (text === this.shown) return;
    this.label.textContent = text;
    this.autoButton.disabled = view.auto;
    this.shown = text;
  }

  private addButton(text: string, title: string, onClick: () => void): HTMLButtonElement {
    const button = this.root.appendChild(document.createElement('button'));
    button.type = 'button';
    button.textContent = text;
    button.title = title;
    button.addEventListener('click', () => {
      // Drop focus so Space/Enter while moving the camera does not press the button again.
      button.blur();
      onClick();
    });
    return button;
  }
}
