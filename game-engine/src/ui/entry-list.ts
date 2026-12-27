// The menu's entry buttons, one per game type: building them, enabling them and working out which one was chosen.
import type { Messages, TextPick } from '../i18n/messages';
import type { Level } from '../sim/level';
import { iconSvg, type IconName } from './icons';
import type { TextScope } from '../i18n/text-scope';

/** What an entry's setup screen says: the label of its level switch and the hint under each level. */
export interface EntrySetup {
  readonly levelLabel: TextPick;
  readonly hints: (m: Messages) => Record<Level, string>;
  /** True when the entry opens the lobby (who plays, where and in which team) instead of one level for the game. */
  readonly lobby?: boolean;
}

/** One menu entry: the game type it starts, its words and icon, whether it is the main one, and its setup screen. */
export interface MenuEntry<T extends string> {
  readonly value: T;
  readonly label: TextPick;
  readonly icon: IconName;
  readonly primary: boolean;
  /** The setup screen the entry opens before it starts, or null when pressing it starts at once. */
  readonly setup: EntrySetup | null;
}

export class EntryList<T extends string> {
  private readonly buttons = new Map<T, HTMLButtonElement>();

  /**
   * Activates entries directly because embedded games can be sandboxed without form submission.
   * A separate form submit still falls back to the focused or first enabled entry.
   */
  public constructor(
    form: HTMLFormElement,
    private readonly entries: readonly MenuEntry<T>[],
    private readonly texts: TextScope,
    private readonly focused: T,
    onPick: (entry: MenuEntry<T>) => void,
  ) {
    for (const entry of entries) {
      const button = form.appendChild(this.button(entry));
      button.addEventListener('click', () => {
        if (!button.disabled) onPick(entry);
      });
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const picked = this.pick((event as SubmitEvent).submitter ?? null);
      if (picked) onPick(picked);
    });
  }

  /** Marks the game mode whose settings are open, or clears the selection on Back. */
  public markCurrent(value: T | null): void {
    for (const [mode, button] of this.buttons) button.setAttribute('aria-current', String(mode === value));
  }

  /** Gives the keyboard focus to the button of `value`. */
  public focus(value: T): void {
    this.buttons.get(value)?.focus();
  }

  /** Lets the player choose `value`, or not; the focused entry regains the focus when enabled again. */
  public setEnabled(value: T, enabled: boolean): void {
    const button = this.buttons.get(value);
    if (!button) return;
    button.disabled = !enabled;
    // Disabling took the focus away; give it back if nothing else has it.
    const active = document.activeElement;
    if (enabled && value === this.focused && (!active || active === document.body)) button.focus();
  }

  /** The entry `submitter` is, or else the focused entry, or else the first enabled one; null when none is enabled. */
  private pick(submitter: HTMLElement | null): MenuEntry<T> | null {
    const enabled = [...this.buttons].filter(([, button]) => !button.disabled);
    const pressed = enabled.find(([, button]) => button === submitter);
    const chosen = pressed ?? enabled.find(([value]) => value === this.focused) ?? enabled[0];
    return this.entries.find((entry) => entry.value === chosen?.[0]) ?? null;
  }

  private button(entry: MenuEntry<T>): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.name = 'type';
    button.value = entry.value;
    button.className = entry.primary ? 'entry primary' : 'entry';
    button.innerHTML = iconSvg(entry.icon);
    this.texts.bind(button.appendChild(document.createElement('span')), entry.label);
    this.buttons.set(entry.value, button);
    return button;
  }
}
