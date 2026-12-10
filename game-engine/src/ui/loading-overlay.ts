// Full-screen loader shown while a map is made: a spinning wheel, a title, the current step and, when needed, one
// button or two (Back to menu, and Download match log in dev builds, when an online match is over). Its words are
// bound in a TextScope, so they follow a change of language.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** An empty text. */
const NO_TEXT: TextPick = () => '';

export class LoadingOverlay {
  private readonly titleLine: HTMLDivElement;
  private readonly stageLine: HTMLDivElement;
  private readonly action: HTMLButtonElement;
  private readonly secondary: HTMLButtonElement;
  private onAction: (() => void) | null = null;
  private onSecondary: (() => void) | null = null;

  /** Builds the loader inside `root` (hidden until `show`), its words bound in `texts`. `root` should cover the window. */
  public constructor(
    private readonly root: HTMLElement,
    private readonly texts: TextScope,
  ) {
    root.hidden = true;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    const panel = root.appendChild(document.createElement('div'));
    panel.className = 'panel loading-panel';
    panel.appendChild(document.createElement('div')).className = 'spinner';
    this.titleLine = panel.appendChild(document.createElement('div'));
    this.titleLine.className = 'title';
    this.stageLine = panel.appendChild(document.createElement('div'));
    this.stageLine.className = 'stage';
    this.action = this.button(panel, () => this.onAction?.());
    this.secondary = this.button(panel, () => this.onSecondary?.());
  }

  /** Shows a button labelled `label` that runs `onClick`; null takes it away. `show` takes it away too. */
  public setAction(label: TextPick | null, onClick: () => void = () => {}): void {
    this.action.hidden = label === null;
    this.texts.bind(this.action, label ?? NO_TEXT);
    this.onAction = label === null ? null : onClick;
  }

  /** Shows a second button labelled `label` that runs `onClick`; null takes it away. `show` takes it away too. */
  public setSecondaryAction(label: TextPick | null, onClick: () => void = () => {}): void {
    this.secondary.hidden = label === null;
    this.texts.bind(this.secondary, label ?? NO_TEXT);
    this.onSecondary = label === null ? null : onClick;
  }

  /** True while the loader is on screen. */
  public get visible(): boolean {
    return !this.root.hidden;
  }

  /** Shows the loader with `title` (e.g. which map) and an empty step line, covering and blocking the game. */
  public show(title: TextPick): void {
    this.texts.bind(this.titleLine, title);
    this.texts.bind(this.stageLine, NO_TEXT);
    this.root.classList.remove('failed', 'done');
    this.setAction(null);
    this.setSecondaryAction(null);
    this.root.hidden = false;
  }

  /** Shows `text` as the current step, e.g. `Shaping the land`. Call as each step starts. */
  public setStage(text: TextPick): void {
    this.texts.bind(this.stageLine, (m) => `${text(m)}…`);
  }

  /** Shows `text` as an error and stops the wheel; the loader stays up. Call when a load fails. */
  public showError(text: TextPick): void {
    this.root.classList.add('failed');
    this.texts.bind(this.stageLine, text);
  }

  /** Shows `text` as the result of finished work and stops the wheel; the loader stays up. */
  public showDone(text: TextPick): void {
    this.root.classList.add('done');
    this.texts.bind(this.stageLine, text);
  }

  /** Takes the loader off the screen. */
  public hide(): void {
    this.root.hidden = true;
  }

  /** A hidden button in `panel` that runs `onClick`. */
  private button(panel: HTMLElement, onClick: () => void): HTMLButtonElement {
    const button = panel.appendChild(document.createElement('button'));
    button.type = 'button';
    button.hidden = true;
    button.addEventListener('click', onClick);
    return button;
  }
}
