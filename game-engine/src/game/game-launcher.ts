// Runs the way into the game: the start menu, then the loader while the first map is made, then the Game. Also the
// world source the Game loads later maps from, behind the same loader.
import * as Duration from 'effect/Duration';
import * as Effect from 'effect/Effect';
import type { Level } from '../sim/level';
import type { MatchSeat } from '../sim/match-seat';
import type { Translator } from '../i18n/translator';
import { HubConnection, type HubConnectionShape } from '../multiplayer/hub-connection';
import type { MatchLinkShape } from '../multiplayer/match-link';
import { probeServer, type ServerStatus } from '../multiplayer/server-probe';
import { LoadingOverlay } from '../ui/loading-overlay';
import { StartMenu } from '../ui/start-menu';
import { DEV_AIDS } from './dev-aids';
import { Game } from './game';
import { MapCharts } from './map-charts';
import { MenuBackdrop } from './menu-backdrop';
import type { GameElements } from './game-elements';
import { OnlineMatch } from './online-match';
import { isSelfTestPage, selfTestPage } from './self-test-page';
import { GAME_CONFIG } from './game-config';
import { type GameType, menuEntries, parseGameType, setupTypeIn, usualSeats, writeGameTypeToUrl } from './game-type';
import { parseLevel, writeLevelToUrl } from './level-choice';
import { loadPlayerName } from './player-name';
import { parseSeed, parseSeedText, randomSeed, writeSeedToUrl } from './seed';
import { serverStatusState, serverStatusText } from './server-status-text';
import type { LoadedWorld } from './world-assembler';
import { WORLD_GEN_STAGES, type WorldGenStage } from './world-gen-job';
import type { WorldLoaderShape } from './world-loader';
import type { WorldGenFailed } from './world-gen-errors';

/** The page elements the launcher needs: the game's own, plus the menu, loader and error roots. */
export interface LauncherElements extends GameElements {
  readonly menuRoot: HTMLElement;
  readonly loadingRoot: HTMLElement;
  /** Shows a fatal error, e.g. no WebGL. */
  readonly showError: (message: string) => void;
}

/** Seconds a failed "New map" message stays up before the loader gives the old map back. */
const FAILED_LOAD_TIME = Duration.seconds(3);

export class GameLauncher {
  private readonly overlay: LoadingOverlay;
  private game: Game | null = null;
  /** The game type chosen in the start menu; "New map" keeps it. */
  private gameType: GameType = 'raiders';
  /** The level chosen for a computer or raiders game; "New map" keeps it. */
  private level: Level = 'medium';
  /** Who takes part in a game against the computer, chosen in its lobby; "New map" keeps them. */
  private seats: readonly MatchSeat[] | undefined;
  /** The showcase map behind the start and lobby screens. */
  private readonly backdrop: MenuBackdrop;

  /**
   * Prepares the loading overlay inside `elements.loadingRoot`, making worlds with `loader`, checking the game server
   * through `hub`, playing online matches through `link` and showing text in `translator`'s language; nothing shows
   * until `start`.
   */
  public constructor(
    private readonly elements: LauncherElements,
    private readonly loader: WorldLoaderShape,
    private readonly hub: HubConnectionShape,
    private readonly link: MatchLinkShape,
    private readonly translator: Translator,
  ) {
    this.overlay = new LoadingOverlay(elements.loadingRoot, translator.scope());
    this.backdrop = new MenuBackdrop(elements.renderer, matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /**
   * Shows the loader until the showcase map is drawn (or for `menuWaitSeconds`), then the start menu, the map and the
   * music together. Dev builds opened as `?selftest` run the determinism self-test instead.
   * Call once.
   */
  public start(): void {
    document.body.classList.add('in-menu');
    if (DEV_AIDS && isSelfTestPage(location.search)) {
      Effect.runFork(selfTestPage(this.overlay));
      return;
    }
    this.overlay.show((m) => m.menu.preparing);
    const drawn = Effect.callback<void>((resume) => this.backdrop.start(this.loader, () => resume(Effect.void)));
    const ready = Effect.raceFirst(drawn, Effect.sleep(Duration.seconds(GAME_CONFIG.menuWaitSeconds)));
    Effect.runFork(Effect.andThen(ready, Effect.sync(() => this.showMenu())));
  }

  /**
   * Replaces the loader with the start menu, its seed and game type taken from the URL, starts the music, and checks
   * whether the game server is there; Online can be chosen only once it is.
   */
  private showMenu(): void {
    this.overlay.hide();
    const onlineSeed = new URLSearchParams(location.search).has('seed') ? parseSeed(location.search) : randomSeed();
    const online = import.meta.env.MODE !== 'opengame';
    const focused = parseGameType(location.search);
    const menu = new StartMenu<GameType>(this.elements.menuRoot, {
      initialSeed: parseSeed(location.search),
      parseSeed: parseSeedText,
      randomSeed,
      entries: menuEntries(online),
      initialLevel: parseLevel(location.search),
      focused: !online && focused === 'online' ? 'computer' : focused,
      openSetup: setupTypeIn(location.search),
      seats: (level) => usualSeats('computer', level),
      charts: new MapCharts(this.loader).chart,
      onStart: (type, choice) =>
        void Effect.runFork(this.begin(choice?.seed ?? onlineSeed, type, choice?.level ?? 'medium', choice?.seats)),
      texts: this.translator.scope(),
      newScope: () => this.translator.scope(),
      language: { current: this.translator.language, choose: (language) => this.translator.setLanguage(language) },
      playerName: (m) => loadPlayerName(m.lobby.defaultPlayer),
      sound: this.elements.audio.sound,
    });
    this.elements.audio.menu();
    if (!online) return;
    menu.setServerStatus((m) => m.menu.server.checking, 'checking');
    menu.setChoiceEnabled('online', false);
    Effect.runFork(this.checkServer(menu));
  }

  /** Probes the game server and shows the answer in `menu`; an offline reason is logged once. */
  private checkServer(menu: StartMenu<GameType>): Effect.Effect<void> {
    return probeServer.pipe(
      Effect.provideService(HubConnection, this.hub),
      Effect.flatMap((status: ServerStatus) =>
        Effect.sync(() => {
          if (status.state === 'offline') console.info('Game server offline:', status.reason);
          menu.setServerStatus(serverStatusText(status), serverStatusState(status));
          menu.setChoiceEnabled('online', status.state === 'online');
        }),
      ),
    );
  }

  /**
   * Loads the first map for `seed` as a game of `type` at `level`, with `seats` taking part, behind the loader, then creates and starts the game on
   * it; an Online game opens the lobby instead, where `seed` is the first seed offered for a new lobby.
   */
  private begin(seed: number, type: GameType, level: Level, seats?: readonly MatchSeat[]): Effect.Effect<void> {
    return Effect.suspend(() => {
      // A showcase map still being made would hold up the worker: give it up, the sky stays.
      if (!this.backdrop.showing) this.backdrop.stop();
      writeGameTypeToUrl(type);
      if (type === 'online') {
        return new OnlineMatch(this.elements, this.loader, this.link, this.overlay, this.elements.menuRoot, seed, this.translator, this.backdrop.stop).play();
      }
      this.gameType = type;
      this.level = level;
      this.seats = seats;
      writeLevelToUrl(level);
      writeSeedToUrl(seed);
      return this.loadWorld(seed, (loaded) => {
        this.backdrop.stop();
        document.body.classList.remove('in-menu');
        this.game = new Game(this.elements, loaded, this.loadWorld, this.translator.scope());
        this.game.start();
      });
    });
  }

  /** The world source: shows the loader, makes the world off the main thread, hands it to `show`, hides the loader. */
  private readonly loadWorld = (seed: number, show: (loaded: LoadedWorld) => void): Effect.Effect<void> =>
    Effect.suspend(() => {
      this.overlay.show((m) => m.match.makingMap(seed));
      const params = { seed, width: GAME_CONFIG.mapSize, height: GAME_CONFIG.mapSize };
      const onStage = (stage: WorldGenStage): void => this.overlay.setStage(WORLD_GEN_STAGES[stage]);
      return this.loader.load(params, onStage, this.gameType, 0, this.level, this.seats).pipe(
        Effect.matchEffect({
          onFailure: (error) => this.loadFailed(error),
          onSuccess: (loaded) => this.showLoaded(loaded, show),
        }),
      );
    });

  /** Tells the player the map could not be made; with a game running, its old map comes back after a while. */
  private loadFailed(error: WorldGenFailed): Effect.Effect<void> {
    return Effect.suspend(() => {
      console.error(error);
      this.overlay.showError((m) => m.match.mapFailed);
      // Before the first map the error stays up.
      if (!this.game) return Effect.void;
      const hideLater = Effect.andThen(Effect.sleep(FAILED_LOAD_TIME), Effect.sync(() => this.overlay.hide()));
      return Effect.asVoid(Effect.forkDetach(hideLater));
    });
  }

  /** Hands `loaded` to `show` and hides the loader; `show` throws only without WebGL, which is shown as a fatal error. */
  private showLoaded(loaded: LoadedWorld, show: (loaded: LoadedWorld) => void): Effect.Effect<void> {
    return Effect.try({ try: () => show(loaded), catch: (error) => error }).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          console.error(error);
          this.elements.showError(this.translator.messages.match.noWebGl);
        }),
      ),
      Effect.andThen(Effect.sync(() => this.overlay.hide())),
    );
  }
}
