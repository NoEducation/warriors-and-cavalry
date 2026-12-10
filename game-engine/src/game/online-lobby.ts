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
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { Translator } from '../i18n/translator';

export class OnlineLobby {
  private browser: LobbyBrowser | null = null;
  private room: LobbyRoom | null = null;
  private screenTexts: TextScope | null = null;

  /**
   * The lobby screens inside `root`, over `online`, whose player goes by `playerName`; new lobbies default to `seed`.
   * Their text is in `translator`'s language.
   */
  public constructor(
    private readonly root: HTMLElement,
    private readonly online: OnlineSession,
    private playerName: string,
    private readonly seed: number,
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
        onUpdate: (lobby) => self.room?.show(lobby),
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
      this.room = null;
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
        texts: this.newScreen(),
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
    this.browser = null;
    const room: LobbyRoom = new LobbyRoom(this.root, lobby, {
      playerId: this.online.playerId,
      texts: this.newScreen(),
      onLeave: () => void Effect.runFork(this.inRoom(room, this.online.lobby.leave(), () => this.openBrowser(null))),
      onStart: () => void Effect.runFork(this.inRoom(room, this.online.lobby.start(), () => Effect.void)),
    });
    this.room = room;
  }

  /** Runs `call` from `room` with its buttons disabled, then `next`; a refusal is shown in the room. */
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

  /** Drops the text bindings of the screen being replaced and returns a fresh scope for the next one. */
  private newScreen(): TextScope {
    this.screenTexts?.dispose();
    this.screenTexts = this.translator.scope();
    return this.screenTexts;
  }

  /** Takes the screens away. */
  private close(): void {
    this.screenTexts?.dispose();
    this.screenTexts = null;
    this.browser = null;
    this.room = null;
    this.root.hidden = true;
    this.root.replaceChildren();
  }
}
