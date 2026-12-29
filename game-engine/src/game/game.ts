// Owns every game object and the current world, and runs the frame loop.
import * as Effect from 'effect/Effect';
import type { CommandInbox } from '../multiplayer/command-inbox';
import { LocalInbox } from '../multiplayer/local-inbox';
import type { LockstepMatch } from '../multiplayer/lockstep-match';
import { BuildingMeshFactory } from '../render/building-mesh-factory';
import { OpeningPanel } from '../ui/opening-panel';
import { FogOfWarPass } from '../render/fog/fog-of-war-pass';
import { CameraRig } from '../render/camera-rig';
import { CAMERA_CONFIG } from '../render/camera-math';
import { groundHeightAt } from '../render/ground-height-at';
import { PixelRenderer } from '../render/pixel-renderer';
import { PlacementGhost } from '../render/placement-ghost';
import { ReachRings } from '../render/reach-rings';
import { SelectionRings } from '../render/selection-rings';
import { TargetMarks } from '../render/target-marks';
import { TileHighlight } from '../render/tile-highlight';
import { WallLineGhost } from '../render/wall-line-ghost';
import { WallTargetHighlight } from '../render/wall-target-highlight';
import { WorldView } from '../render/world-view';
import { TICKS_PER_SECOND } from '../sim/game-time';
import type * as THREE from 'three';
import type { UnitView } from '../sim/unit-view';
import { PlayerSight } from '../sim/player-sight';
import type { World } from '../sim/world';
import type { OutcomeView } from '../sim/world-command';
import { Hud } from '../ui/hud';
import { ResourceBar } from '../ui/resource-bar';
import { WorkerSigns } from '../ui/worker-signs';
import { DEV_AIDS } from './dev-aids';
import { attackedBy } from './attack-target';
import { BackgroundClock } from './background-clock';
import { backToStart } from './back-to-menu';
import { FpsDisplay } from './fps-display';
import { type GameAudio, hearingRadius } from './game-audio';
import type { GameElements, WorldSource } from './game-elements';
import { senderFor } from './command-sender';
import { runSelfTest } from './determinism-self-test';
import { commandFailureText } from './failure-text';
import { ComputerSeats } from './computer-seats';
import { listen } from './listen';
import { advanceLockstep, lockstepDrawFraction } from './lockstep-frame';
import { GAME_CONFIG } from './game-config';
import { GameInput } from './game-input';
import { KingdomEnd } from './kingdom-end';
import { GameMenuInput } from './game-menu-input';
import { MapWidgets } from './map-widgets';
import { randomSeed, writeSeedToUrl } from './seed';
import { SimulationRunner } from './simulation-runner';
import { StatusDisplay } from './status-display';
import { workerSignPlaces } from './worker-sign-places';
import type { LoadedWorld } from './world-assembler';
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** The status widgets the frame loop refreshes. */
interface GameWidgets {
  readonly fpsDisplay: FpsDisplay;
  readonly status: StatusDisplay;
  readonly map: MapWidgets;
  readonly signs: WorkerSigns;
}

/** How an online match catches up after falling behind its gate. */

export class Game {
  private readonly end = new KingdomEnd();
  private readonly worldView = new WorldView();
  private readonly highlight = new TileHighlight();
  private readonly ghostFactory = new BuildingMeshFactory();
  private readonly ghost = new PlacementGhost(this.ghostFactory);
  private readonly wallGhost = new WallLineGhost(this.ghostFactory);
  private readonly rings = new SelectionRings();
  private readonly reachRings = new ReachRings();
  private readonly wallTarget = new WallTargetHighlight();
  private readonly marks = new TargetMarks();
  private readonly rig = new CameraRig(GAME_CONFIG.mapSize, GAME_CONFIG.mapSize);
  private readonly runner = new SimulationRunner(TICKS_PER_SECOND);
  /** Steps the simulation while the tab is hidden and no frames come. */
  private readonly backgroundClock = new BackgroundClock(() => this.advance(performance.now(), GAME_CONFIG.maxTicksInBackground));
  private closeUp = false;
  private readonly pixelRenderer: PixelRenderer;
  private readonly hud: Hud;
  private readonly audio: GameAudio;
  private readonly input: GameInput;
  private readonly menu: GameMenuInput;
  private readonly widgets: GameWidgets;
  /** The world currently shown. Game is its only owner and passes it to whoever needs it; `loadMap` replaces it. */
  private world: World;
  /** What the player sees of `world`, and the fog drawn over the rest; made anew with each new map. */
  private sight: PlayerSight;
  private fog: FogOfWarPass | null = null;
  /** Every command of every player goes through it: the lockstep match's in an online match; cleared with each new map. */
  private readonly inbox: CommandInbox;
  /** The computer players of the current world (none outside a war match); an online match plays them in its own ticks; made anew with each new map. */
  private seats: ComputerSeats;
  private lastFrameTime: number | null = null;
  /** True while a new map is being loaded; "New map" is ignored meanwhile. */
  private loading = false;

  /**
   * Builds the scene, HUD, resource bar, build bar and input, showing `first`; later maps come from `loadWorld`.
   * With `lockstep`, plays an online match: every command goes through its turns, ticks never pass its gate, pause and
   * speed are fixed and "New map" does nothing. In a war match the computer plays the
   * slots each loaded world names, online on every client alike. Throws without WebGL.
   */
  public constructor(
    elements: GameElements,
    first: LoadedWorld,
    private readonly loadWorld: WorldSource,
    private readonly texts: TextScope,
    private readonly lockstep: LockstepMatch | null = null,
    private readonly exit: () => void = backToStart,
  ) {
    const { canvas, hudRoot, resourceRoot, buildBarRoot } = elements;
    this.pixelRenderer = elements.renderer.get();
    this.world = first.world;
    this.sight = new PlayerSight(first.world);
    this.inbox = lockstep?.inbox ?? new LocalInbox();
    this.seats = new ComputerSeats(first.world, first.computers);
    this.audio = elements.audio;
    this.hud = new Hud(hudRoot, texts, DEV_AIDS ? () => this.onNewMap() : null, elements.audio.sound);
    if (lockstep) this.joinLockstep(lockstep);
    this.input = this.createInput(canvas, buildBarRoot);
    this.menu = new GameMenuInput(hudRoot.parentElement ?? document.body, this.runner, texts, exit);
    this.widgets = this.createWidgets(resourceRoot, hudRoot.parentElement ?? hudRoot);
    // These stay across maps: the ghosts in the scene, the tile indicator over the picture with the target marks.
    this.marks.scene.add(this.highlight.object);
    this.worldView.scene.add(this.ghost.object, this.wallGhost.object, this.rings.object, this.reachRings.object, this.wallTarget.object);
    this.showWorld(first);
  }

  /** The current world's tick count, for status displays such as the online badge. */
  public get tickCount(): number {
    return this.world.tickCount;
  }

  /** The current world's match outcome, read by an online match to notice the end its rules reach. */
  public get outcome(): OutcomeView {
    return this.world.outcome;
  }

  /**
   * In an online match, plays every tick whose turns are in, then stops the match (see `LockstepMatch.finish`). Call
   * when the match ends with turns still unplayed. Does nothing in a local game.
   */
  public finishLockstep(): void {
    this.lockstep?.finish(this.world);
  }

  /** Shows `text` for a moment, such as a player having left the match. */
  public announce(text: TextPick): void {
    this.hud.showMessage(text, GAME_CONFIG.newsSeconds);
  }

  /** Dismiss the game menu before the online result screen is shown. */
  public closeMatchMenu(): void {
    this.input.closePanels();
    this.menu.stop();
  }

  /**
   * Sizes the renderer, follows window resizes and starts the frame loop, and the background clock that keeps the
   * simulation running while the tab is hidden. Call once after construction.
   */
  public start(): void {
    this.onResize();
    this.exposeDebugHandles();
    Effect.runFork(this.live());
    requestAnimationFrame(this.onFrame);
  }

  /** Follows window resizes and the page's visibility for as long as it runs: for the game's whole life. */
  private live(): Effect.Effect<never> {
    const following = Effect.all([
      listen(window, 'resize', this.onResize),
      listen(window, 'keydown', (event) => {
        if (!this.loading) this.menu.onKeyDown(event);
      }),
      this.backgroundClock.follow(),
    ]);
    return Effect.scoped(Effect.andThen(following, Effect.never));
  }

  /**
   * Loads the world for `seed` through the world source and shows it, replacing the current one, which keeps running
   * until then. Keeps building tools, pause and speed. Drops demolition and any wall drag. Ignored while a load runs
   * and in an online match.
   */
  public loadMap(seed: number): Effect.Effect<void> {
    return Effect.suspend(() => {
      if (this.loading || this.lockstep) return Effect.void;
      this.loading = true;
      const load = this.loadWorld(seed, (loaded) => {
        this.world = loaded.world;
        this.sight = new PlayerSight(loaded.world);
        this.inbox.clear();
        this.seats = new ComputerSeats(loaded.world, loaded.computers);
        this.input.resetForNewMap();
        this.runner.reset();
        this.showWorld(loaded);
      });
      return Effect.ensuring(load, Effect.sync(() => (this.loading = false)));
    });
  }

  /** Fixes pause and speed, lets the match play the computers in its ticks, and shows the home player's commands that failed when their turn was applied. */
  private joinLockstep(lockstep: LockstepMatch): void {
    lockstep.playComputers(this.seats);
    this.runner.lockToRealTime();
    this.hud.setClockHint((m) => m.hud.onlineClockHint);
    lockstep.inbox.onHomeFailure((command, result) =>
      this.hud.showMessage(commandFailureText(this.world, command, result.reason), GAME_CONFIG.messageSeconds),
    );
  }

  /** Creates the keyboard, pointer and canvas input, acting on the HUD, hover outline, ghosts, camera and runner. */
  private createInput(canvas: HTMLCanvasElement, buildBarRoot: HTMLElement): GameInput {
    const { hud, texts, highlight, ghost, wallGhost, wallTarget, marks, rig, runner } = this;
    const currentWorld = (): World => this.world;
    const placeOf = (world: World, unit: UnitView, out: THREE.Vector3): boolean => {
      const units = this.worldView.units;
      if (units) units.placeOf(world, unit, this.drawFraction, out);
      return units !== null;
    };
    const shownAt = (world: World, unit: UnitView, out: THREE.Vector3): boolean =>
      this.worldView.units?.isHidden(unit) === false && placeOf(world, unit, out);
    return new GameInput(canvas, buildBarRoot, { hud, texts, highlight, ghost, wallGhost, wallTarget, marks, rig, runner, currentWorld, sight: () => this.sight, send: senderFor(this.inbox), placeOf, shownAt, speak: this.audio.speak,
      admin: DEV_AIDS && !this.lockstep ? { mapShown: () => this.sight.isRevealed, showMap: () => this.sight.reveal(this.world) } : null });
  }

  /** Creates the FPS reading, the clock, resource bar and affordability display, the minimap and raid warning. Call after `createInput`. */
  private createWidgets(resourceRoot: HTMLElement, overlayRoot: HTMLElement): GameWidgets {
    return {
      fpsDisplay: new FpsDisplay(this.hud, GAME_CONFIG.fpsSamples, GAME_CONFIG.fpsUpdateMs),
      status: new StatusDisplay(
        this.hud,
        new ResourceBar(resourceRoot, this.texts),
        this.input.buildInput,
        this.runner,
        new OpeningPanel(overlayRoot, this.texts),
      ),
      map: new MapWidgets(overlayRoot, this.rig, this.texts),
      signs: new WorkerSigns(overlayRoot, this.texts),
    };
  }

  /**
   * Shows `this.world`, with the terrain data `loaded` came with, in the scene and its seed on the HUD, and points the
   * camera at the player's home area (the map centre without one).
   */
  private showWorld(loaded: LoadedWorld): void {
    if (!this.lockstep) this.end.watch(this.world);
    this.worldView.showWorld(this.world, loaded.terrain, this.sight);
    this.fog?.dispose();
    this.fog = new FogOfWarPass(this.world.map, this.worldView.torchLights);
    this.widgets.map.showWorld(loaded);
    const own = this.world.homeAreas.find((area) => area.slot === this.world.homeSlot);
    if (own) this.rig.focusOn(own.cx + 0.5, own.cy + 0.5, CAMERA_CONFIG.homeAreaDistance);
    else this.rig.focusOn(this.world.map.width / 2, this.world.map.height / 2);
    this.highlight.hide();
    this.hud.setSeed(this.world.map.seed);
  }

  private exposeDebugHandles(): void {
    if (!DEV_AIDS) return;
    const game = this;
    window.debug = window.__debug = {
      admin: (visible = true) => {
        this.hud.showDiagnostics(visible);
        if (visible) this.input.admin?.open();
        else this.input.admin?.leave();
      },
      renderer: this.pixelRenderer.webgl,
      game,
      runner: this.runner,
      selfTest: () => runSelfTest(() => performance.now()),
      get world(): World {
        return game.world;
      },
    };
  }

  private onNewMap(): void {
    if (this.loading || this.lockstep) return;
    const seed = randomSeed();
    writeSeedToUrl(seed);
    Effect.runFork(this.loadMap(seed));
  }

  private readonly onFrame = (time: number): void => {
    // Frame order: ticks → sight and fog → camera → hover and wall target → world view update (at the tick fraction) → enemy and move hover and target marks → selection rings and building
    // panel → status → FPS → render, the tile indicator and target marks last.
    const dt = this.advance(time, GAME_CONFIG.maxTicksPerFrame);
    this.updateFog(dt);
    if (this.closeUp !== (this.rig.viewDistance <= GAME_CONFIG.detailDistance)) this.onResize();
    if (!this.lockstep && this.world.finished) {
      this.input.closePanels();
      this.end.frame(this.world, this.rig, time, this.texts,
        () => Effect.runFork(this.loadMap(this.world.map.seed)), this.exit, (won) => this.audio.finale(won));
      this.rig.followGround((x, z) => groundHeightAt(this.world.map, x, z), dt);
      this.worldView.look(this.rig.camera, this.rig.focusPoint, this.rig.viewDistance);
      this.worldView.finale(this.world, this.end.seconds(time), this.end.centre);
      this.pixelRenderer.render(this.worldView.scene, this.rig.camera, this.fog);
      requestAnimationFrame(this.onFrame);
      return;
    }
    this.rig.update(dt, this.input.keyboard);
    this.rig.followGround((x, z) => groundHeightAt(this.world.map, x, z), dt);
    this.input.tileHover.update(this.rig.camera, this.world);
    this.input.wallTargetHover.update(this.rig.camera, this.world);
    const focus = this.rig.focusPoint;
    this.worldView.look(this.rig.camera, focus, this.rig.viewDistance);
    this.worldView.update(this.world, this.drawFraction);
    this.audio.update(this.world, { ...focus, radius: hearingRadius(this.rig.viewDistance), distance: this.rig.viewDistance, heading: this.rig.heading }, this.sight);
    this.input.showSelection(this.world);
    this.input.enemyHover.update(this.rig.camera, this.world);
    this.input.moveHover.update(this.world);
    this.marks.update(this.world, attackedBy(this.world, this.input.selection.selected, this.sight), this.worldView.units, this.drawFraction, this.rig.camera);
    this.rings.update(this.world, this.input.selection.selected, this.worldView.units, this.drawFraction);
    this.reachRings.update(this.world, this.input.selection.selected, this.worldView.units, this.drawFraction);
    this.input.buildings.update(this.world);
    this.input.technology.update(this.world);
    this.input.army.update(this.world);
    this.input.admin?.update(this.world);
    this.widgets.status.update(this.world);
    this.widgets.map.update(this.world, this.sight, time);
    this.updateSigns();
    this.widgets.fpsDisplay.addFrame(dt, time);
    this.pixelRenderer.render(this.worldView.scene, this.rig.camera, this.fog);
    if (this.marks.any || this.highlight.object.visible) this.pixelRenderer.renderOver(this.marks.scene, this.rig.camera);
    requestAnimationFrame(this.onFrame);
  };

  /** Moves the signs over the buildings without a worker with the camera. Call after the camera moved. */
  private updateSigns(): void {
    const { camera, viewDistance: distance } = this.rig;
    const { clientWidth: width, clientHeight: height } = this.pixelRenderer.webgl.domElement;
    this.widgets.signs.update(workerSignPlaces(this.world, { camera, distance, width, height, pointed: this.input.tileHover.hovered }));
  }

  /** Looks around for the player, sets the light to the hour and rolls the fog on by `dt` seconds; it lifts once the match is over for them. */
  private updateFog(dt: number): void {
    if (this.world.finished) this.sight.reveal(this.world);
    this.sight.refresh(this.world);
    this.fog?.update(this.sight, dt, this.sight.isRevealed, this.world.tickCount + this.drawFraction);
  }

  /**
   * Runs the ticks due for the real time since the last frame or background step, `time` being a `performance.now()`
   * reading, at most `maxTicks`; in an online match through `advanceLockstep`. Returns the seconds that passed.
   */
  private advance(time: number, maxTicks: number): number {
    const dt = this.lastFrameTime === null ? 0 : Math.max(0, time - this.lastFrameTime) / 1000;
    this.lastFrameTime = time;
    if (this.lockstep) {
      const frame = { match: this.lockstep, runner: this.runner, world: this.world, pacing: GAME_CONFIG.lockstepPacing, ticksPerSecond: TICKS_PER_SECOND };
      advanceLockstep(frame, dt, maxTicks);
    } else {
      for (let left = this.runner.ticksFor(dt, maxTicks); left > 0 && !this.world.finished; left--) {
        this.seats.beforeTick(this.world, this.inbox);
        this.world.tick();
      }
    }
    return dt;
  }

  /** The fraction of a tick to draw the world at: see `lockstepDrawFraction` in an online match. */
  private get drawFraction(): number {
    return this.lockstep ? lockstepDrawFraction(this.lockstep, this.runner) : this.runner.tickFraction;
  }

  private readonly onResize = (): void => {
    this.closeUp = this.rig.viewDistance <= GAME_CONFIG.detailDistance;
    const size = this.pixelRenderer.resize(this.closeUp);
    if (size) this.rig.setAspect(size.width / size.height);
  };
}
