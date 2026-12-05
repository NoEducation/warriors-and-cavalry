// Plays one online match: connects, finds an opponent through the lobby, makes the world for this player's slot, runs
// the Game on the match's turns, and shows how the match ended. Lives as long as the page.
import * as Effect from 'effect/Effect';
import * as Schedule from 'effect/Schedule';
import type * as Scope from 'effect/Scope';
import { LockstepMatch } from '../multiplayer/lockstep-match';
import type { MatchEnd } from '../multiplayer/match-events';
import type { MatchLinkShape, OnlineSession } from '../multiplayer/match-link';
import type { MatchStart, TurnClosed } from '../multiplayer/protocol';
import { wellFormedTurn } from '../multiplayer/turn-commands';
import type { LoadingOverlay } from '../ui/loading-overlay';
import { Game } from './game';
import { backToMenu } from './back-to-menu';
import { GAME_CONFIG } from './game-config';
import type { GameElements } from './game-elements';
import { exposeMatchDebug } from './match-debug-tools';
import { BADGE_EVERY, MatchStatus } from './match-status';
import { decidedEnd, type EndText, matchEndText, type OnlineFailure, onlineFailureText } from './match-end-text';
import { OnlineLobby } from './online-lobby';
import { loadPlayerName } from './player-name';
import { WORLD_GEN_STAGES } from './world-gen-job';
import type { WorldLoaderShape } from './world-loader';

export class OnlineMatch {
  private ended = false;
  /** The slot this player plays; set when the match starts. */
  private homeSlot = 0;
  /** Malformed commands skipped from received turns, for `window.__debug.match`. */
  private droppedCommands = 0;
  /** The game being played, once the world is made. */
  private game: Game | null = null;
  private readonly status: MatchStatus;

  /**
   * A match shown in `elements`, its world made by `loader`, talking to the server through `link`, behind `overlay`;
   * the lobby screens are shown in `menuRoot`, new lobbies on `seed` unless the player types another.
   */
  public constructor(
    private readonly elements: GameElements,
    private readonly loader: WorldLoaderShape,
    private readonly link: MatchLinkShape,
    private readonly overlay: LoadingOverlay,
    private readonly menuRoot: HTMLElement,
    private readonly seed: number,
  ) {
    this.status = new MatchStatus(elements.hudRoot.parentElement ?? elements.hudRoot);
  }

  /** Plays the match until the page leaves; a failure before the game starts is shown with "Back to menu". Never fails. */
  public play(): Effect.Effect<void> {
    return Effect.scoped(this.session()).pipe(
      Effect.catch((failure: OnlineFailure) =>
        Effect.sync(() => this.showOver({ title: 'Match over', detail: onlineFailureText(failure) })),
      ),
    );
  }

  private session(): Effect.Effect<void, OnlineFailure, Scope.Scope> {
    const self = this;
    return Effect.gen(function* () {
      self.overlay.show('Online');
      self.overlay.setStage('Connecting to the server');
      const playerName = loadPlayerName();
      const online = yield* self.link.open(playerName);
      self.overlay.hide();
      const start = yield* new OnlineLobby(self.menuRoot, online, playerName, self.seed).run();
      self.homeSlot = start.yourSlot;
      const match = self.lockstepFor(online, start);
      yield* online.follow(start.matchId, { onTurn: (turn) => self.receive(match, turn), onEnd: (end) => self.end(match, end) });

      self.overlay.show(`Making map ${start.seed}`);
      const params = { seed: start.seed, width: GAME_CONFIG.mapSize, height: GAME_CONFIG.mapSize };
      const onStage = (stage: keyof typeof WORLD_GEN_STAGES): void => self.overlay.setStage(WORLD_GEN_STAGES[stage]);
      const loaded = yield* self.loader.load(params, onStage, 'online', start.yourSlot);
      if (self.ended) return yield* Effect.never;

      document.body.classList.remove('in-menu');
      self.overlay.hide();
      const game = new Game(self.elements, loaded, () => Effect.void, match);
      self.game = game;
      game.start();
      if (import.meta.env.DEV) {
        exposeMatchDebug(match, start.yourSlot, game, {
          pingMs: () => self.status.pingMs,
          droppedCommands: () => self.droppedCommands,
        });
      }
      yield* online.ready(start.matchId);
      yield* self.status.follow(online, match, start.yourSlot);
      yield* Effect.forkScoped(self.watchOutcome(match, game, online, start));
      return yield* Effect.never;
    });
  }

  /** The lockstep match for `start`, sending its commands and checksums through `online`, in the order they come. */
  private lockstepFor(online: OnlineSession, start: MatchStart): LockstepMatch {
    // runFork starts each call at once, so SignalR sends them in the order the game made them.
    const send = (call: Effect.Effect<void, { readonly message: string }>): void =>
      void Effect.runFork(call.pipe(Effect.catch((error) => Effect.sync(() => console.warn('Online call failed:', error.message)))));
    return new LockstepMatch(start, {
      sendCommand: (command) => send(online.submit(start.matchId, command)),
      reportChecksum: (report) => send(online.reportChecksum(start.matchId, report)),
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
    this.showOver(matchEndText(end));
  }

  private showOver(text: EndText): void {
    this.overlay.show(text.title);
    this.overlay.showError(text.detail);
    this.overlay.setAction('Back to menu', backToMenu);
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
