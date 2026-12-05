// A lobby from the inside: its name and seed, the players by slot, Leave, and Start match for the host.
import { menuButton } from './menu-parts';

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
    this.leave = buttons.appendChild(menuButton('Leave', () => options.onLeave()));
    this.start = buttons.appendChild(menuButton('Start match', () => options.onStart()));
    this.start.classList.add('primary');
    root.replaceChildren(panel);
    root.hidden = false;
    this.show(view);
  }

  /** Shows the lobby as it is now. Call with every update the server sends. */
  public show(view: LobbyRoomView): void {
    this.view = view;
    this.title.textContent = view.name;
    this.seedLine.textContent = `Map seed ${view.seed}`;
    this.members.replaceChildren(
      ...Array.from({ length: view.capacity }, (_, slot) => this.memberLine(view.members.find((each) => each.slot === slot))),
    );
    this.status.textContent = this.isHost ? (this.isFull ? '' : 'Waiting for a second player…') : 'Waiting for the host to start…';
    this.start.hidden = !this.isHost;
    this.refreshButtons();
  }

  /** Shows `text` (a refusal) under the players. */
  public setMessage(text: string): void {
    this.status.textContent = text;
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
      line.textContent = 'Open slot';
      return line;
    }
    const marks = [member.playerId === this.view.hostPlayerId ? 'host' : null, member.playerId === this.options.playerId ? 'you' : null];
    const suffix = marks.filter((mark) => mark !== null).join(', ');
    line.textContent = suffix ? `${member.displayName} (${suffix})` : member.displayName;
    return line;
  }
}
