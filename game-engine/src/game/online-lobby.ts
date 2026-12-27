// Finds an opponent through the lobby: the lobby browser, then the room of the lobby created or joined, until the
// host starts the match. The screens are shown in the menu's root; the server's messages drive them.
import * as Deferred from 'effect/Deferred';
import * as Effect from 'effect/Effect';
import * as Exit from 'effect/Exit';
import type * as Scope from 'effect/Scope';
import { BUILD_ID } from '../multiplayer/build-id';
import { ConnectionLost, type HubCallFailed, ProtocolBroken } from '../multiplayer/hub-errors';
import type { LobbyView } from '../multiplayer/lobby-protocol';
import type { OnlineSession } from '../multiplayer/match-link';
import type { MatchStart } from '../multiplayer/protocol';
import { LobbyBrowser } from '../ui/lobby-browser';
import { LobbyRoom } from '../ui/lobby-room';
import { backToMenu } from './back-to-menu';
import { lobbyNameOrDefault, lobbyRefusalText } from './lobby-text';
import { cleanPlayerName, savePlayerName } from './player-name';
import { parseSeedText, randomSeed } from './seed';
import type { Level } from '../sim/level';
import type { ChartSource } from '../ui/lobby-form';
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { Translator } from '../i18n/translator';

export class OnlineLobby {
  private browser: LobbyBrowser | null = null;
  private room: LobbyRoom | null = null;
  /** The last lobby the server told of: its first news can come before the answer to joining it. */
  private latest: LobbyView | null = null;
  private browserTexts: TextScope | null = null;

  /**
   * The lobby screens inside `root`, over `online`, whose player goes by `playerName`; new lobbies default to `seed` and
   * `charts` draws their maps. Their text is in `translator`'s language.
   */
  public constructor(
    private readonly root: HTMLElement,
    private readonly online: OnlineSession,
    private playerName: string,
    private readonly seed: number,
    private readonly charts: ChartSource,
    private readonly translator: Translator,
  ) {}

  /**
   * Shows the lobby browser and succeeds with the `MatchStarting` of the lobby the player ends up in, once its host
   * starts it; the screens are then gone. Fails when the connection is lost or the server sends something malformed.
   */
  public run(): Effect.Effect<MatchStart, ProtocolBroken | ConnectionLost, Scope.Scope> {
    const self = this;
    return Effect.gen(function* () {
      const started = yield* Deferred.make<MatchStart, ProtocolBroken | ConnectionLost>();
      yield* self.online.lobby.watch({
        onList: (lobbies) => self.browser?.showLobbies(lobbies),
        onUpdate: (lobby) => {
          self.latest = lobby;
          self.room?.show(lobby);
        },
        onClosed: () => void Effect.runFork(self.openBrowser((m) => m.lobby.closed)),
        onStart: (start) => Deferred.doneUnsafe(started, Exit.succeed(start)),
        onMalformed: (reason) => Deferred.doneUnsafe(started, Exit.fail(new ProtocolBroken({ message: reason }))),
        onLost: (reason) => Deferred.doneUnsafe(started, Exit.fail(new ConnectionLost({ message: reason }))),
      });
      yield* self.openBrowser(null);
      return yield* Deferred.await(started);
    }).pipe(Effect.ensuring(Effect.sync(() => this.close())));
  }

  /** Shows the lobby browser with `message`, and fetches the open lobbies (from now on the server sends each change). */
  private openBrowser(message: TextPick | null): Effect.Effect<void> {
    return Effect.suspend(() => {
      this.closeRoom();
      this.closeBrowser();
      this.browser = new LobbyBrowser(this.root, {
        playerName: this.playerName,
        initialSeed: this.seed,
        buildId: BUILD_ID,
        parseSeed: parseSeedText,
        randomSeed,
        onCreate: (name, lobbyName, seed) =>
          void Effect.runFork(this.enter(name, (host) => this.online.lobby.create(lobbyNameOrDefault(lobbyName, host, this.translator.messages), seed))),
        onJoin: (name, lobbyId) => void Effect.runFork(this.enter(name, () => this.online.lobby.join(lobbyId))),
        onRefresh: () => void Effect.runFork(this.refresh()),
        onBack: backToMenu,
        texts: (this.browserTexts = this.translator.scope()),
      });
      this.browser.setMessage(message);
      return this.refresh();
    });
  }

  private refresh(): Effect.Effect<void> {
    return this.online.lobby.list().pipe(
      Effect.match({
        onFailure: (error) => this.browser?.setMessage(lobbyRefusalText(error.message)),
        onSuccess: (lobbies) => this.browser?.showLobbies(lobbies),
      }),
    );
  }

  /**
   * Says Hello again if the name changed, then creates or joins a lobby with `call` (given the player's cleaned name);
   * its room follows.
   */
  private enter(typedName: string, call: (name: string) => Effect.Effect<LobbyView, HubCallFailed>): Effect.Effect<void> {
    const browser = this.browser;
    const fallback = this.translator.messages.lobby.defaultPlayer;
    const name = cleanPlayerName(typedName, fallback);
    const rename = name === this.playerName ? Effect.void : this.online.rename(name);
    const self = this;
    return Effect.gen(function* () {
      browser?.setBusy(true);
      yield* rename;
      self.playerName = name;
      savePlayerName(name, fallback);
      const lobby = yield* call(name);
      self.openRoom(lobby);
    }).pipe(
      Effect.catch((error: HubCallFailed) =>
        Effect.sync(() => {
          browser?.setBusy(false);
          browser?.setMessage(lobbyRefusalText(error.message));
        }),
      ),
    );
  }

  private openRoom(lobby: LobbyView): void {
    this.closeBrowser();
    const calls = this.online.lobby;
    const ask = (call: Effect.Effect<void, HubCallFailed>): void => void Effect.runFork(this.ask(room, call));
    const room: LobbyRoom = new LobbyRoom(this.root, lobby, {
      playerId: this.online.playerId,
      parseSeed: parseSeedText,
      randomSeed,
      charts: this.charts,
      texts: this.translator.scope(),
      onMove: (row, slot) => ask(calls.moveSeat(row, slot)),
      onTeam: (row, team) => ask(calls.setTeam(row, team)),
      onComputer: (row, level: Level | null) => ask(calls.setComputer(row, level)),
      onMap: (seed, sites) => ask(calls.setMap(seed, sites)),
      onLeave: () => void Effect.runFork(this.inRoom(room, calls.leave(), () => this.openBrowser(null))),
      onStart: () => void Effect.runFork(this.inRoom(room, calls.start(), () => Effect.void)),
    });
    this.room = room;
    if (this.latest?.lobbyId === lobby.lobbyId) room.show(this.latest);
  }

  /** Makes a change to the lobby; the server's update shows it, a refusal is shown in `room`. */
  private ask(room: LobbyRoom, call: Effect.Effect<void, HubCallFailed>): Effect.Effect<void> {
    return Effect.catch(call, (error: HubCallFailed) => Effect.sync(() => room.setMessage(lobbyRefusalText(error.message))));
  }

  /** Runs `call` from `room` with Start shut, then `next`; a refusal is shown in the room. */
  private inRoom(room: LobbyRoom, call: Effect.Effect<void, HubCallFailed>, next: () => Effect.Effect<void>): Effect.Effect<void> {
    return Effect.gen(function* () {
      room.setBusy(true);
      yield* call;
      room.setBusy(false);
      yield* next();
    }).pipe(
      Effect.catch((error: HubCallFailed) =>
        Effect.sync(() => {
          room.setBusy(false);
          room.setMessage(lobbyRefusalText(error.message));
        }),
      ),
    );
  }

  private closeBrowser(): void {
    this.browser = null;
    this.browserTexts?.dispose();
    this.browserTexts = null;
  }

  private closeRoom(): void {
    this.room?.remove();
    this.room = null;
  }

  /** Takes the screens away. */
  private close(): void {
    this.closeBrowser();
    this.closeRoom();
    this.root.hidden = true;
    this.root.replaceChildren();
  }
}
