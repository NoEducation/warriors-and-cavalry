// The small panel above the build bar while a Gate, Stairs or Tower is chosen: which way it will face, buttons to turn
// it and to go back to the automatic facing.
import type { Facing } from '../sim/facing';
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** What the facing panel shows: the facing the next building gets, and whether it is the automatic one. */
export interface FacingView {
  readonly facing: Facing;
  readonly auto: boolean;
}

export class FacingPanel {
  private readonly root: HTMLDivElement;
  private readonly label: HTMLSpanElement;
  private readonly autoButton: HTMLButtonElement;
  /** The facing and auto the label shows now; the label is rebound only when they change. */
  private shown = '';

  /**
   * Builds the hidden panel inside `parent`, its words bound in `texts`; `onTurn(steps)` runs for the turn buttons (1 clockwise, -1
   * anticlockwise) and `onAuto` for the Auto button. Create once at setup.
   */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    onTurn: (steps: number) => void,
    onAuto: () => void,
  ) {
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = 'facing-panel panel';
    this.root.hidden = true;
    this.addButton(() => '⟲', (m) => m.build.facing.turnLeft, () => onTurn(-1));
    this.label = this.root.appendChild(document.createElement('span'));
    this.label.className = 'facing';
    this.addButton(() => '⟳', (m) => m.build.facing.turnRight, () => onTurn(1));
    this.autoButton = this.addButton((m) => m.build.facing.auto, (m) => m.build.facing.autoTip, onAuto);
    const hint = this.root.appendChild(document.createElement('span'));
    hint.className = 'hint';
    hint.textContent = 'R';
  }

  /** Shows `view`, or hides the panel for null. Cheap to call every frame: the DOM changes only when the text does. */
  public update(view: FacingView | null): void {
    this.root.hidden = view === null;
    if (!view) return;
    const { facing, auto } = view;
    const shown = `${facing}|${auto}`;
    if (shown === this.shown) return;
    this.texts.bind(this.label, (m) => m.build.facing.line(m.build.facing.directions[facing], auto));
    this.autoButton.disabled = auto;
    this.shown = shown;
  }

  private addButton(text: TextPick, title: TextPick, onClick: () => void): HTMLButtonElement {
    const button = this.root.appendChild(document.createElement('button'));
    button.type = 'button';
    this.texts.bind(button, text);
    this.texts.bindAttribute(button, 'title', title);
    button.addEventListener('click', () => {
      // Drop focus so Space/Enter while moving the camera does not press the button again.
      button.blur();
      onClick();
    });
    return button;
  }
}
