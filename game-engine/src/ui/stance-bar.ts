// The four stance buttons in the panel of the selected soldiers, with a line that says what a stance does.
import type { TextScope } from '../i18n/text-scope';
import { type Stance, STANCES } from '../sim/stance';
import { type IconName, iconSvg } from './icons';

const STANCE_ICONS: Readonly<Record<Stance, IconName>> = Object.freeze({
  aggressive: 'stanceAggressive', defensive: 'stanceDefensive', stand: 'stanceStand', raze: 'stanceRaze',
});

export class StanceBar {
  private readonly buttons = new Map<Stance, HTMLButtonElement>();
  private readonly name: HTMLElement;
  private readonly hint: HTMLElement;
  /** The stance all selected soldiers share; null when they differ. */
  private current: Stance | null = null;
  private pointed: Stance | null = null;

  /** Builds the bar inside `parent`, its words bound in `texts`; `onStance` hears the stance the player picks. */
  public constructor(parent: HTMLElement, private readonly texts: TextScope, onStance: (stance: Stance) => void) {
    const row = parent.appendChild(document.createElement('div'));
    row.className = 'stances';
    for (const stance of STANCES) {
      const button = row.appendChild(document.createElement('button'));
      button.type = 'button';
      button.innerHTML = iconSvg(STANCE_ICONS[stance]);
      button.setAttribute('aria-pressed', 'false');
      texts.bindAttribute(button, 'aria-label', (m) => `${m.panel.stances[stance].name} · ${m.panel.stances[stance].hint}`);
      button.addEventListener('click', () => {
        // Drop focus so Space or Enter later does not press the button again.
        button.blur();
        onStance(stance);
      });
      button.addEventListener('pointerenter', () => this.point(stance));
      button.addEventListener('pointerleave', () => this.point(null));
      this.buttons.set(stance, button);
    }
    // The words have a fixed height, so nothing moves under the cursor.
    const words = parent.appendChild(document.createElement('div'));
    words.className = 'stance-words';
    this.name = words.appendChild(document.createElement('strong'));
    this.hint = words.appendChild(document.createElement('span'));
    this.describe();
  }

  /** Lights `stance`, or none when the selected soldiers differ (null). Touches the DOM only on a change. */
  public update(stance: Stance | null): void {
    if (stance === this.current) return;
    this.current = stance;
    for (const [each, button] of this.buttons) button.setAttribute('aria-pressed', String(each === stance));
    this.describe();
  }

  private point(stance: Stance | null): void {
    this.pointed = stance;
    this.describe();
  }

  /** Describes the stance under the cursor, else the one in force. */
  private describe(): void {
    const stance = this.pointed ?? this.current;
    this.texts.bind(this.name, (m) => (stance ? m.panel.stances[stance].name : m.panel.stancesDiffer));
    this.texts.bind(this.hint, (m) => (stance ? m.panel.stances[stance].hint : ''));
  }
}
