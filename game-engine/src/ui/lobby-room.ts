// A lobby from the inside: its name and seed, the players by slot, Leave, and Start match for the host.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { menuButton, unbindChildren } from './menu-parts';

/** A lobby as its members see it (the server's `LobbyView`). */
export interface LobbyRoomView {
  readonly name: string;
  readonly seed: number;
  readonly hostPlayerId: string;
  readonly capacity: number;
  readonly members: readonly { readonly playerId: string; readonly displayName: string; readonly slot: number }[];
}

/** What the room's buttons do. */
export interface LobbyRoomOptions {
  /** The player looking at the room, to mark "you" and to know whether they are the host. */
  readonly playerId: string;
  readonly onLeave: () => void;
  readonly onStart: () => void;
  /** The room's text bindings; whoever replaces the room disposes them. */
  readonly texts: TextScope;
}

export class LobbyRoom {
  private readonly title: HTMLHeadingElement;
  private readonly seedLine: HTMLParagraphElement;
  private readonly members: HTMLOListElement;
  private readonly status: HTMLDivElement;
  private readonly start: HTMLButtonElement;
  private readonly leave: HTMLButtonElement;
  private view: LobbyRoomView;
  private busy = false;

  /** Builds the room inside `root` (replacing what was there) showing `view`. */
  public constructor(
    root: HTMLElement,
    view: LobbyRoomView,
    private readonly options: LobbyRoomOptions,
  ) {
    this.view = view;
    const panel = document.createElement('div');
    panel.className = 'panel menu-panel lobby-panel';
    this.title = panel.appendChild(document.createElement('h1'));
    this.seedLine = panel.appendChild(document.createElement('p'));
    this.members = panel.appendChild(document.createElement('ol'));
    this.members.className = 'lobby-members';
    this.status = panel.appendChild(document.createElement('div'));
    this.status.className = 'hint';
    const buttons = panel.appendChild(document.createElement('div'));
    buttons.className = 'lobby-buttons';
    this.leave = buttons.appendChild(menuButton((m) => m.lobby.leave, () => options.onLeave(), options.texts));
    this.start = buttons.appendChild(menuButton((m) => m.lobby.startMatch, () => options.onStart(), options.texts));
    this.start.classList.add('primary');
    root.replaceChildren(panel);
    root.hidden = false;
    this.show(view);
  }

  /** Shows the lobby as it is now. Call with every update the server sends. */
  public show(view: LobbyRoomView): void {
    this.view = view;
    this.title.textContent = view.name;
    const { seed } = view;
    this.options.texts.bind(this.seedLine, (m) => m.lobby.mapSeed(seed));
    unbindChildren(this.options.texts, this.members);
    this.members.replaceChildren(
      ...Array.from({ length: view.capacity }, (_, slot) => this.memberLine(view.members.find((each) => each.slot === slot))),
    );
    const status: TextPick = this.isHost
      ? this.isFull
        ? (): string => ''
        : (m) => m.lobby.waitingForSecond
      : (m) => m.lobby.waitingForHost;
    this.options.texts.bind(this.status, status);
    this.start.hidden = !this.isHost;
    this.refreshButtons();
  }

  /** Shows `text` (a refusal) under the players. */
  public setMessage(text: TextPick): void {
    this.options.texts.bind(this.status, text);
  }

  /** Disables the buttons while a call to the server is under way. */
  public setBusy(busy: boolean): void {
    this.busy = busy;
    this.refreshButtons();
  }

  private get isHost(): boolean {
    return this.view.hostPlayerId === this.options.playerId;
  }

  private get isFull(): boolean {
    return this.view.members.length >= this.view.capacity;
  }

  private refreshButtons(): void {
    this.leave.disabled = this.busy;
    this.start.disabled = this.busy || !this.isFull;
  }

  private memberLine(member: LobbyRoomView['members'][number] | undefined): HTMLLIElement {
    const line = document.createElement('li');
    if (!member) {
      line.className = 'open';
      this.slotLabel(line);
      this.options.texts.bind(line, (m) => m.lobby.openSlot);
      return line;
    }
    const isHost = member.playerId === this.view.hostPlayerId;
    const isYou = member.playerId === this.options.playerId;
    this.slotLabel(line);
    this.options.texts.bind(line, (m) => {
      const suffix = [isHost ? m.lobby.hostMark : null, isYou ? m.lobby.youMark : null].filter((mark) => mark !== null).join(', ');
      return suffix ? `${member.displayName} (${suffix})` : member.displayName;
    });
    return line;
  }

  /** Gives `line` the word its numbered `Slot` label shows (CSS writes it before the line's text). */
  private slotLabel(line: HTMLLIElement): void {
    this.options.texts.bindAttribute(line, 'data-slot', (m) => m.lobby.slot);
  }
}
