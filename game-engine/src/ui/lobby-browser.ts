// The lobby browser: the player's name, the open lobbies with Join, and a form to create a lobby (its name and seed).
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { menuButton, menuField, unbindChildren } from './menu-parts';

/** One open lobby as the list shows it (the server's `LobbySummary`). */
export interface LobbyListEntry {
  readonly lobbyId: string;
  readonly name: string;
  readonly hostName: string;
  readonly hostBuildId: string;
  readonly players: number;
  readonly capacity: number;
}

/** What the browser needs from the game: first values, seed rules, this build, and what each button does. */
export interface LobbyBrowserOptions {
  readonly playerName: string;
  readonly initialSeed: number;
  /** This client's build: lobbies of another build are shown but cannot be joined. */
  readonly buildId: string;
  /** The seed typed as `text`, or null when it is not a valid seed. */
  readonly parseSeed: (text: string) => number | null;
  readonly randomSeed: () => number;
  readonly onCreate: (playerName: string, lobbyName: string, seed: number) => void;
  readonly onJoin: (playerName: string, lobbyId: string) => void;
  readonly onRefresh: () => void;
  readonly onBack: () => void;
  /** The browser's text bindings; whoever replaces the browser disposes them. */
  readonly texts: TextScope;
}

export class LobbyBrowser {
  private readonly nameInput: HTMLInputElement;
  private readonly list: HTMLUListElement;
  private readonly message: HTMLDivElement;
  private readonly lobbyName: HTMLInputElement;
  private readonly seed: HTMLInputElement;
  private readonly buttons: HTMLButtonElement[] = [];
  private readonly texts: TextScope;

  /** Builds the browser inside `root` (replacing what was there) and shows it, with "Loading lobbies" in the list. */
  public constructor(
    root: HTMLElement,
    private readonly options: LobbyBrowserOptions,
  ) {
    const texts = (this.texts = options.texts);
    const panel = document.createElement('form');
    panel.className = 'panel menu-panel lobby-panel';
    panel.addEventListener('submit', (event) => {
      event.preventDefault();
      this.create();
    });
    texts.bind(panel.appendChild(document.createElement('h1')), (m) => m.lobby.title);
    this.nameInput = panel.appendChild(menuField((m) => m.lobby.yourName, options.playerName, 32, texts)).querySelector('input')!;

    const header = panel.appendChild(document.createElement('div'));
    header.className = 'lobby-header';
    texts.bind(header.appendChild(document.createElement('span')), (m) => m.lobby.openLobbies);
    header.appendChild(this.button((m) => m.lobby.refresh, () => options.onRefresh()));
    this.list = panel.appendChild(document.createElement('ul'));
    this.list.className = 'lobby-list';
    this.showLobbies(null);

    const create = panel.appendChild(document.createElement('div'));
    create.className = 'lobby-create';
    this.lobbyName = create.appendChild(menuField((m) => m.lobby.lobby, '', 40, texts)).querySelector('input')!;
    texts.bindAttribute(this.lobbyName, 'placeholder', (m) => m.lobby.lobbyPlaceholder);
    const seedField = create.appendChild(menuField((m) => m.lobby.seed, String(options.initialSeed), 10, texts));
    this.seed = seedField.querySelector('input')!;
    this.seed.inputMode = 'numeric';
    seedField.appendChild(this.button((m) => m.menu.random, () => (this.seed.value = String(options.randomSeed()))));
    panel.appendChild(this.button((m) => m.lobby.createLobby, null)).classList.add('primary');

    this.message = panel.appendChild(document.createElement('div'));
    this.message.className = 'hint';
    panel.appendChild(this.button((m) => m.lobby.back, () => options.onBack()));
    root.replaceChildren(panel);
    root.hidden = false;
  }

  /** Shows `lobbies` in the list; null while they are still being fetched. Call with every list the server sends. */
  public showLobbies(lobbies: readonly LobbyListEntry[] | null): void {
    unbindChildren(this.texts, this.list);
    if (lobbies === null || lobbies.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      this.texts.bind(empty, (m) => (lobbies === null ? m.lobby.loading : m.lobby.none));
      this.list.replaceChildren(empty);
      return;
    }
    this.list.replaceChildren(...lobbies.map((lobby) => this.row(lobby)));
  }

  /** Shows `text` under the form (a refusal, or why the player is back here); null clears it. */
  public setMessage(text: TextPick | null): void {
    this.texts.bind(this.message, text ?? ((): string => ''));
  }

  /** Disables every button while a call to the server is under way. */
  public setBusy(busy: boolean): void {
    for (const button of this.buttons) button.disabled = busy || button.dataset.locked === 'true';
  }

  private row(lobby: LobbyListEntry): HTMLLIElement {
    const row = document.createElement('li');
    const name = row.appendChild(document.createElement('span'));
    name.className = 'name';
    name.textContent = lobby.name;
    this.texts.bindAttribute(name, 'title', (m) => m.lobby.host(lobby.hostName));
    row.appendChild(document.createElement('span')).textContent = `${lobby.players}/${lobby.capacity}`;
    const sameBuild = lobby.hostBuildId === this.options.buildId;
    const full = lobby.players >= lobby.capacity;
    const join = row.appendChild(this.button((m) => (sameBuild ? m.lobby.join : m.lobby.differentVersion), () => this.join(lobby.lobbyId)));
    join.dataset.locked = String(!sameBuild || full);
    join.disabled = !sameBuild || full;
    const mine = this.options.buildId;
    if (!sameBuild) this.texts.bindAttribute(join, 'title', (m) => m.lobby.versionTip(lobby.hostBuildId, mine));
    return row;
  }

  private join(lobbyId: string): void {
    this.setMessage(null);
    this.options.onJoin(this.nameInput.value, lobbyId);
  }

  private create(): void {
    const seed = this.options.parseSeed(this.seed.value);
    if (seed === null) {
      this.setMessage((m) => m.menu.seedHint);
      this.seed.focus();
      return;
    }
    this.setMessage(null);
    this.options.onCreate(this.nameInput.value, this.lobbyName.value, seed);
  }

  /** A button running `onClick`, or the form's submit button when `onClick` is null. */
  private button(text: TextPick, onClick: (() => void) | null): HTMLButtonElement {
    const button = menuButton(text, onClick, this.texts);
    this.buttons.push(button);
    return button;
  }
}
