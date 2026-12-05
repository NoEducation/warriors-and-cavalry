// Full-screen loader shown while a map is made: a spinning wheel, a title, the current step and, when needed, one
// button or two (Back to menu, and Download match log in dev builds, when an online match is over).

export class LoadingOverlay {
  private readonly titleLine: HTMLDivElement;
  private readonly stageLine: HTMLDivElement;
  private readonly action: HTMLButtonElement;
  private readonly secondary: HTMLButtonElement;
  private onAction: (() => void) | null = null;
  private onSecondary: (() => void) | null = null;

  /** Builds the loader inside `root` (hidden until `show`). `root` should cover the window. */
  public constructor(private readonly root: HTMLElement) {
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
  public setAction(label: string | null, onClick: () => void = () => {}): void {
    this.action.hidden = label === null;
    this.action.textContent = label ?? '';
    this.onAction = label === null ? null : onClick;
  }

  /** Shows a second button labelled `label` that runs `onClick`; null takes it away. `show` takes it away too. */
  public setSecondaryAction(label: string | null, onClick: () => void = () => {}): void {
    this.secondary.hidden = label === null;
    this.secondary.textContent = label ?? '';
    this.onSecondary = label === null ? null : onClick;
  }

  /** True while the loader is on screen. */
  public get visible(): boolean {
    return !this.root.hidden;
  }

  /** Shows the loader with `title` (e.g. which map) and an empty step line, covering and blocking the game. */
  public show(title: string): void {
    this.titleLine.textContent = title;
    this.stageLine.textContent = '';
    this.root.classList.remove('failed', 'done');
    this.setAction(null);
    this.setSecondaryAction(null);
    this.root.hidden = false;
  }

  /** Shows `text` as the current step, e.g. `Shaping the land`. Call as each step starts. */
  public setStage(text: string): void {
    this.stageLine.textContent = `${text}…`;
  }

  /** Shows `text` as an error and stops the wheel; the loader stays up. Call when a load fails. */
  public showError(text: string): void {
    this.root.classList.add('failed');
    this.stageLine.textContent = text;
  }

  /** Shows `text` as the result of finished work and stops the wheel; the loader stays up. */
  public showDone(text: string): void {
    this.root.classList.add('done');
    this.stageLine.textContent = text;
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
