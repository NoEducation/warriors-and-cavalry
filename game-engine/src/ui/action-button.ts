// One icon button of the action menu, with a small badge and a tooltip that slides in while the cursor is on it.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { type IconName, iconSvg } from './icons';

/** What an action button shows and does. */
export interface ActionEntry {
  readonly icon: IconName;
  readonly name: TextPick;
  /** The tooltip's second line; `setHint` changes it. */
  readonly hint: TextPick;
  /** The label of the key that does the same. */
  readonly key: string;
  readonly onClick: () => void;
}

export class ActionButton {
  public readonly element: HTMLButtonElement;
  private readonly badge: HTMLSpanElement;
  private readonly hint: HTMLSpanElement;
  private active = false;

  /** Builds the button inside `parent`, its words bound in `texts`. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    private readonly entry: ActionEntry,
  ) {
    const button = parent.appendChild(document.createElement('button'));
    this.element = button;
    button.type = 'button';
    button.className = 'action';
    button.innerHTML = iconSvg(entry.icon);
    this.badge = this.addSpan(button, 'badge');
    const tip = this.addSpan(button, 'tip');
    // The button's own label says all of it, so screen readers do not hear it twice.
    tip.setAttribute('aria-hidden', 'true');
    texts.bind(this.addSpan(tip, 'name'), (m) => m.build.toolTip(entry.name(m), entry.key));
    this.hint = this.addSpan(tip, 'hint');
    this.setBadge(() => entry.key);
    this.setHint(entry.hint);
    button.addEventListener('click', () => {
      // Drop focus so Space or Enter later does not press the button again.
      button.blur();
      entry.onClick();
    });
  }

  /** Shows `text` in the button's corner. */
  public setBadge(text: TextPick): void {
    this.texts.bind(this.badge, text);
  }

  /** Shows `hint` as the tooltip's second line. */
  public setHint(hint: TextPick): void {
    const { name, key } = this.entry;
    this.texts.bind(this.hint, hint);
    this.texts.bindAttribute(this.element, 'aria-label', (m) => `${m.build.toolTip(name(m), key)} · ${hint(m)}`);
  }

  /** Shows the button as switched on or off. Touches the DOM only on a change. */
  public setActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    this.element.setAttribute('aria-pressed', String(active));
    this.element.classList.toggle('active', active);
  }

  private addSpan(parent: HTMLElement, className: string): HTMLSpanElement {
    const span = parent.appendChild(document.createElement('span'));
    span.className = className;
    return span;
  }
}
