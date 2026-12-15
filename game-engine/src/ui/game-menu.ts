// A modal above the game. The browser manages focus and keeps the map and HUD inert while it is open.
import type { TextScope } from '../i18n/text-scope';
import { iconSvg } from './icons';
import { menuButton } from './menu-parts';

export class GameMenu {
  private readonly dialog: HTMLDialogElement;
  private readonly title: HTMLHeadingElement;
  private readonly detail: HTMLParagraphElement;
  private readonly resume: HTMLButtonElement;
  private readonly exit: HTMLButtonElement;
  private confirming = false;

  /** Build the two screens once. Only an explicit confirmation calls `onExit`. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    private readonly online: boolean,
    private readonly onResume: () => void,
    onExit: () => void,
  ) {
    const dialog = this.dialog = parent.appendChild(document.createElement('dialog'));
    dialog.className = 'panel menu-panel game-menu';
    dialog.setAttribute('aria-labelledby', 'game-menu-title');
    dialog.setAttribute('aria-describedby', 'game-menu-detail');
    const crest = dialog.appendChild(document.createElement('span'));
    crest.setAttribute('aria-hidden', 'true');
    crest.innerHTML = iconSvg('crest');
    this.title = dialog.appendChild(document.createElement('h2'));
    this.title.id = 'game-menu-title';
    this.detail = dialog.appendChild(document.createElement('p'));
    this.detail.id = 'game-menu-detail';
    this.resume = dialog.appendChild(menuButton((m) => m.match.menu.resume, () => this.back(), texts));
    this.resume.className = 'primary';
    this.exit = dialog.appendChild(menuButton((m) => m.match.menu.end, () => {
      if (this.confirming) onExit();
      else this.showScreen(true);
    }, texts));
    dialog.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (!event.repeat) this.back();
    });
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.back();
    });
  }

  /** True while either screen is shown. */
  public get open(): boolean { return this.dialog.open; }

  /** Open on the safe choice, including after a cancelled confirmation. */
  public show(): void {
    this.showScreen(false);
    this.dialog.showModal();
  }

  /** Dismiss both screens, including when a match ends remotely. */
  public close(): void {
    this.dialog.close();
  }

  private back(): void {
    if (this.confirming) this.showScreen(false);
    else this.onResume();
  }

  private showScreen(confirm: boolean): void {
    this.confirming = confirm;
    const { texts, online } = this;
    texts.bind(this.title, ({ match: { menu } }) =>
      confirm ? (online ? menu.confirmLeave : menu.confirmEnd) : (online ? menu.title : menu.paused));
    this.detail.hidden = !online && !confirm;
    texts.bind(this.detail, ({ match: { menu } }) => {
      if (confirm) return online ? menu.onlineWarning : menu.warning;
      return online ? menu.online : '';
    });
    texts.bind(this.resume, (m) => confirm ? m.match.menu.cancel : m.match.menu.resume);
    texts.bind(this.exit, (m) => confirm ? m.match.backToMenu : (online ? m.match.menu.leave : m.match.menu.end));
    if (this.dialog.open) this.resume.focus();
  }
}
