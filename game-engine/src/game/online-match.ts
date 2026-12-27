// Plays one online match: connects, finds an opponent through the lobby, makes the world for this player's slot, runs
// the Game on the match's turns, and shows how the match ended. Lives as long as the page.
import * as Effect from 'effect/Effect';
import * as Schedule from 'effect/Schedule';
import type * as Scope from 'effect/Scope';
import { BUILD_ID } from '../multiplayer/build-id';
import type { LockstepMatch } from '../multiplayer/lockstep-match';
import { LOCKSTEP_DEFAULTS } from '../multiplayer/lockstep-settings';
import { MatchRecorder } from '../multiplayer/match-recorder';
import type { MatchEnd } from '../multiplayer/match-events';
import type { MatchLinkShape, OnlineSession } from '../multiplayer/match-link';
import { matchSeats } from '../multiplayer/match-seats';
import type { MatchStart, PlayerLeftNotice, TurnClosed } from '../multiplayer/protocol';
import { wellFormedTurn } from '../multiplayer/turn-commands';
import type { LoadingOverlay } from '../ui/loading-overlay';
import { DEV_AIDS } from './dev-aids';
import { Game } from './game';
import { backToMenu } from './back-to-menu';
import { GAME_CONFIG } from './game-config';
import type { GameElements } from './game-elements';
import { downloadMatchLog, exposeMatchDebug } from './match-debug-tools';
import { BADGE_EVERY, MatchStatus } from './match-status';
import { decidedEnd, type EndText, matchEndText, type OnlineFailure, onlineFailureText } from './match-end-text';
import { MapCharts } from './map-charts';
import { OnlineLobby } from './online-lobby';
import { onlineLockstep } from './online-lockstep';
import { loadPlayerName } from './player-name';
import { WORLD_GEN_STAGES } from './world-gen-job';
import type { WorldLoaderShape } from './world-loader';
import type { Translator } from '../i18n/translator';

export class OnlineMatch {
  private ended = false;
  /** The slot this player plays; set when the match starts. */
  private homeSlot = 0;
  /** Malformed commands skipped from received turns, for `window.__debug.match`. */
  private droppedCommands = 0;
  /** The game being played, once the world is made. */
  private game: Game | null = null;
  private readonly status: MatchStatus;
  /** Records the match for its log; replaced when the match starts. */
  private recorder = new MatchRecorder({ buildId: BUILD_ID, seed: 0, mapSize: 0, slot: 0, settings: LOCKSTEP_DEFAULTS, players: [], computers: [] });

  /**
   * A match shown in `elements`, its world made by `loader`, talking to the server through `link`, behind `overlay`;
   * the lobby screens are shown in `menuRoot`, new lobbies on `seed` unless the player types another; its text is in
   * `translator`'s language; `beforeGame` runs right before the match's game is shown (it stops the menu's backdrop).
   */
  public constructor(
    private readonly elements: GameElements,
    private readonly loader: WorldLoaderShape,
    private readonly link: MatchLinkShape,
    private readonly overlay: LoadingOverlay,
    private readonly menuRoot: HTMLElement,
    private readonly seed: number,
    private readonly translator: Translator,
    private readonly beforeGame: () => void = () => {},
  ) {
    this.status = new MatchStatus(elements.hudRoot.parentElement ?? elements.hudRoot, translator.scope());
  }

  /** Plays the match until the page leaves; a failure before the game starts is shown with "Back to menu". Never fails. */
  public play(): Effect.Effect<void> {
    return Effect.scoped(this.session()).pipe(
      Effect.catch((failure: OnlineFailure) =>
        Effect.sync(() => this.showOver({ title: (m) => m.match.over, detail: onlineFailureText(failure) })),
      ),
    );
  }

  private session(): Effect.Effect<void, OnlineFailure, Scope.Scope> {
    const self = this;
    return Effect.gen(function* () {
      self.overlay.show((m) => m.match.online);
      self.overlay.setStage((m) => m.match.connecting);
      const playerName = loadPlayerName(self.translator.messages.lobby.defaultPlayer);
      const online = yield* self.link.open(playerName);
      self.overlay.hide();
      const start = yield* new OnlineLobby(self.menuRoot, online, playerName, self.seed, new MapCharts(self.loader).chart, self.translator).run();
      self.homeSlot = start.yourSlot;
      const { match, recorder } = onlineLockstep(online, start);
      self.recorder = recorder;
      yield* online.follow(start.matchId, { onTurn: (turn) => self.receive(match, turn), onLeft: (notice) => self.announceLeft(start, notice), onEnd: (end) => self.end(match, end) });

      const { seed } = start;
      self.overlay.show((m) => m.match.makingMap(seed));
      const params = { seed: start.seed, width: GAME_CONFIG.mapSize, height: GAME_CONFIG.mapSize };
      const onStage = (stage: keyof typeof WORLD_GEN_STAGES): void => self.overlay.setStage(WORLD_GEN_STAGES[stage]);
      const loaded = yield* self.loader.load(params, onStage, 'online', start.yourSlot, undefined, matchSeats(start));
      if (self.ended) return yield* Effect.never;

      self.beforeGame();
      document.body.classList.remove('in-menu');
      self.overlay.hide();
      const leave = (): void => {
        // Notify the opponent explicitly. A lost connection must not keep the player in the match.
        const quit = online.leave(start.matchId).pipe(Effect.timeout('3 seconds'), Effect.ignore);
        Effect.runFork(Effect.andThen(quit, Effect.sync(backToMenu)));
      };
      const game = new Game(self.elements, { ...loaded, names: new Map(start.players.map((player) => [player.slot, player.displayName])) }, () => Effect.void, self.translator.scope(), match, leave);
      self.game = game;
      game.start();
      if (DEV_AIDS) {
        exposeMatchDebug(match, start.yourSlot, game, {
          pingMs: () => self.status.pingMs,
          droppedCommands: () => self.droppedCommands,
          log: () => self.recorder.toLog(),
        });
      }
      yield* online.ready(start.matchId);
      yield* self.status.follow(online, match, start.yourSlot);
      yield* Effect.forkScoped(self.watchOutcome(match, game, online, start));
      return yield* Effect.never;
    });
  }

  /**
   * Feeds `turn` to `match`, without its malformed commands (every client drops the same ones); a turn out of order is
   * a protocol error that ends it.
   */
  private receive(match: LockstepMatch, turn: TurnClosed): void {
    if (this.ended) return;
    const checked = wellFormedTurn(turn);
    if (checked.dropped > 0) {
      this.droppedCommands += checked.dropped;
      console.warn(`Turn ${turn.number}: skipped ${checked.dropped} malformed command(s)`);
    }
    const receipt = match.receive(checked.turn);
    if (!receipt.ok) this.end(match, { kind: 'protocolError', reason: `turn ${turn.number}, expected ${receipt.expected}` });
  }

  /** Tells the player who left while the match goes on. */
  private announceLeft(start: MatchStart, { slot, reason }: PlayerLeftNotice): void {
    if (this.ended) return;
    const name = start.players.find((player) => player.slot === slot)?.displayName ?? '';
    this.game?.announce((m) => (reason === 'left' ? m.match.playerLeft(name) : m.match.playerDisconnected(name)));
  }

  /**
   * Stops `match` and tells the player why; only the first end counts. When the opponent left, the turns already
   * received are played first: the opponent usually leaves because those turns decided the match, and then the
   * player sees the rules' result rather than "Opponent left".
   */
  private end(match: LockstepMatch, end: MatchEnd): void {
    if (this.ended) return;
    this.ended = true;
    if (end.kind === 'opponentLeft' && this.game) {
      this.game.finishLockstep();
      end = decidedEnd(this.game.outcome, this.homeSlot) ?? end;
    }
    match.stop();
    console.info('Online match over:', end);
    this.recorder.ended(end.kind === 'decided' ? end.outcome : end.kind);
    this.showOver(matchEndText(end), true);
  }

  /** Shows `text` with "Back to menu", and with `withLog` also "Download match log" (dev builds only). */
  private showOver(text: EndText, withLog = false): void {
    this.game?.closeMatchMenu();
    this.overlay.show(text.title);
    this.overlay.showError(text.detail);
    this.overlay.setAction((m) => m.match.backToMenu, backToMenu);
    if (DEV_AIDS && withLog) this.overlay.setSecondaryAction(() => 'Download match log', () => downloadMatchLog(this.recorder.toLog()));
  }

  /** Ends the match once the game's own rules decide it for this player, and leaves it on the server. */
  private watchOutcome(match: LockstepMatch, game: Game, online: OnlineSession, start: MatchStart): Effect.Effect<void> {
    const check = Effect.suspend(() => {
      const decided = this.ended ? null : decidedEnd(game.outcome, start.yourSlot);
      if (!decided) return Effect.void;
      this.end(match, decided);
      return Effect.ignore(online.leave(start.matchId));
    });
    return Effect.asVoid(Effect.repeat(check, Schedule.spaced(BADGE_EVERY)));
  }
}
