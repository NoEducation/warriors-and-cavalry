// An online lobby from the inside: the same map and lines as against the computer, filled with what the server says.
// Everyone chooses their own team and a castle site nobody holds; the host also adds computers, chooses the map and starts the match.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { Level } from '../sim/level';
import { type MatchSeat, seatsProblem } from '../sim/match-seat';
import { type ChartSource, LobbyForm } from './lobby-form';
import { computerName, type SeatLine, YOUR_MARK } from './seat-line';
import { SEAT_ROWS } from './seat-plan';

/** One player's place in a lobby. */
interface LobbyPlace {
  readonly row: number;
  readonly slot: number;
  readonly team: number;
}

/** A lobby as its members see it (the server's `LobbyView`). */
export interface LobbyRoomView {
  /** Grows with every change: a view with a lower one than the last is old. */
  readonly revision: number;
  readonly name: string;
  readonly seed: number;
  readonly hostPlayerId: string;
  /** How many can play: the castle sites of the map. */
  readonly capacity: number;
  readonly members: readonly (LobbyPlace & { readonly playerId: string; readonly displayName: string })[];
  readonly computers: readonly (LobbyPlace & { readonly level: Level })[];
}

/** What the room needs and what its parts ask the server for. */
export interface LobbyRoomOptions {
  /** The player looking at the room, to mark "you" and to know whether they are the host. */
  readonly playerId: string;
  /** The seed typed as `text`, or null when it is not a valid seed. */
  readonly parseSeed: (text: string) => number | null;
  readonly randomSeed: () => number;
  readonly charts: ChartSource;
  readonly onMove: (row: number, slot: number) => void;
  readonly onTeam: (row: number, team: number) => void;
  /** Asks for a computer of `level` in `row`, or with null for the one there to go. */
  readonly onComputer: (row: number, level: Level | null) => void;
  /** Asks for map `seed`, which has `sites` castle sites. */
  readonly onMap: (seed: number, sites: number) => void;
  readonly onLeave: () => void;
  readonly onStart: () => void;
  /** The room's text bindings; the room disposes them when it is removed. */
  readonly texts: TextScope;
}

export class LobbyRoom {
  private readonly form: LobbyForm;
  private readonly isHost: boolean;
  /** The row whose player the next pressed castle site gets; the player's own unless the host chose a computer. */
  private selected: number | null = null;
  /** The map on the screen; null while one is being drawn. */
  private drawn: { readonly seed: number; readonly sites: number } | null = null;
  /** What the server refused last, until something changes. */
  private message: TextPick | null = null;
  private busy = false;

  /** Builds the room inside `root` (replacing what was there) showing `view`, and draws its map. */
  public constructor(
    root: HTMLElement,
    private view: LobbyRoomView,
    private readonly options: LobbyRoomOptions,
  ) {
    this.isHost = view.hostPlayerId === options.playerId;
    root.replaceChildren();
    root.hidden = false;
    this.form = new LobbyForm(root, {
      title: () => this.view.name,
      icon: 'globe',
      seedText: String(view.seed),
      locked: !this.isHost,
      freeSitesOnly: true,
      randomSeed: options.randomSeed,
      charts: options.charts,
      back: (m) => m.lobby.leave,
      start: (m) => m.lobby.startMatch,
      notDrawn: (m) => m.lobby.mapNotDrawn,
      texts: options.texts,
    }, {
      onSite: (slot) => options.onMove(this.selectedRow, slot),
      onSelect: (row) => this.select(row),
      onAdd: (row) => this.addComputer(row),
      onRemove: (row) => options.onComputer(row, null),
      onLevel: options.onComputer,
      onTeam: options.onTeam,
      onSeed: () => this.draw(options.parseSeed(this.form.seed.text)),
      onStart: () => this.start(),
      onBack: options.onLeave,
    });
    this.draw(view.seed);
    this.form.focus();
  }

  /** Shows the lobby as it is now, unless `view` is older than what is shown. Call with every update the server sends. */
  public show(view: LobbyRoomView): void {
    if (view.revision < this.view.revision) return;
    const mapChanged = view.seed !== this.view.seed;
    this.view = view;
    this.message = null;
    // The host drew the map before asking for it; the others draw it now.
    if (mapChanged && !this.isHost) {
      this.form.seed.show(String(view.seed));
      this.draw(view.seed);
    }
    this.update();
  }

  /** Shows `text` (a refusal) under the players, until something changes. */
  public setMessage(text: TextPick): void {
    this.message = text;
    this.update();
  }

  /** Keeps Start shut while a call to the server is under way. */
  public setBusy(busy: boolean): void {
    this.busy = busy;
    this.update();
  }

  /** Takes the room off the page and gives up its chart. Call when leaving it. */
  public remove(): void {
    this.form.remove();
  }

  private get ownRow(): number {
    return this.view.members.find((member) => member.playerId === this.options.playerId)?.row ?? 0;
  }

  /** The chosen row, or the player's own once the chosen computer is gone. */
  private get selectedRow(): number {
    const { selected } = this;
    return selected !== null && this.view.computers.some((computer) => computer.row === selected) ? selected : this.ownRow;
  }

  /** Every player's seat, people and computers. */
  private get seats(): readonly MatchSeat[] {
    const { members, computers } = this.view;
    return [...members.map((member) => ({ ...member, computer: null })), ...computers.map((each) => ({ ...each, computer: each.level }))];
  }

  private select(row: number): void {
    this.selected = row;
    this.message = null;
    this.update();
  }

  /** Asks for a computer as good as the last one, selected once it is there. */
  private addComputer(row: number): void {
    this.selected = row;
    this.options.onComputer(row, this.view.computers.at(-1)?.level ?? 'medium');
  }

  /** Draws map `seed`; the host then tells the others about it, with its number of castle sites. */
  private draw(seed: number | null): void {
    this.drawn = null;
    this.form.seed.setInvalid(seed === null);
    this.update();
    this.form.draw(seed, ({ homeAreas }) => {
      if (seed === null) return;
      this.drawn = { seed, sites: homeAreas.length };
      if (this.isHost && !this.isMapAgreed) this.options.onMap(seed, homeAreas.length);
      this.update();
    });
  }

  /** True when the map on the screen is the one the server has, with the same number of castle sites. */
  private get isMapAgreed(): boolean {
    return this.drawn?.seed === this.view.seed && this.drawn.sites === this.view.capacity;
  }

  private update(): void {
    const { message, selectedRow } = this;
    const problem = seatsProblem(this.seats);
    const lines = Array.from({ length: SEAT_ROWS }, (_, row) => this.line(row));
    const isFull = this.seats.length >= this.view.capacity;
    const tip: TextPick = (m) => (isFull ? m.lobby.noFreeSite : m.lobby.tip(lines[selectedRow].name(m), selectedRow === this.ownRow));
    const status: TextPick = !this.isHost
      ? (m) => `${m.lobby.waitingForHost} ${tip(m)}`
      : problem ? (m) => (problem === 'tooFewPlayers' ? m.lobby.waitingForSecond : m.menu.lobby.oneTeam) : tip;
    this.form.show({
      lines,
      selected: selectedRow,
      status: message ?? status,
      problem: message !== null || (this.isHost && problem === 'oneTeam'),
      canStart: this.canStart,
    });
  }

  private get canStart(): boolean {
    return this.isHost && !this.busy && this.isMapAgreed && seatsProblem(this.seats) === null;
  }

  private start(): void {
    if (this.canStart) this.options.onStart();
  }

  private line(row: number): SeatLine {
    const { members, computers, hostPlayerId, capacity } = this.view;
    const member = members.find((each) => each.row === row);
    const isYou = member?.playerId === this.options.playerId;
    if (member) {
      return {
        seat: { slot: member.slot, team: member.team, computer: null },
        name: (m) => {
          const marks = [member.playerId === hostPlayerId ? m.lobby.hostMark : null, isYou ? m.lobby.youMark : null].filter((mark) => mark !== null);
          return marks.length > 0 ? `${member.displayName} (${marks.join(', ')})` : member.displayName;
        },
        mark: isYou ? YOUR_MARK : ([...member.displayName][0] ?? '?').toUpperCase(),
        isYou,
        canEdit: isYou,
        canRemove: false,
        canSwap: false,
        canAdd: false,
      };
    }
    const computer = computers.find((each) => each.row === row);
    if (computer) {
      const seat = { slot: computer.slot, team: computer.team, computer: computer.level };
      return { seat, name: computerName(row), mark: String(row), isYou: false, canEdit: this.isHost, canRemove: this.isHost, canSwap: false, canAdd: false };
    }
    const hasRoom = members.length + computers.length < capacity;
    const name: TextPick = (m) => (!hasRoom ? m.lobby.noSiteLeft : this.isHost ? m.menu.lobby.add : m.lobby.openSlot);
    return { seat: null, name, mark: '', isYou: false, canEdit: false, canRemove: false, canSwap: false, canAdd: this.isHost && hasRoom };
  }
}
