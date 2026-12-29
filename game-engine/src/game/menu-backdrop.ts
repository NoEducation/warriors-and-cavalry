// The showcase map behind the start screen: a small world with a castle, drawn with the game's renderer at the hour of the browser's
// clock, the camera slowly circling the castle. Nothing is simulated. It lives as long as the Effect `play` returns: interrupting it stops drawing and frees it.
import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import { CameraRig } from '../render/camera-rig';
import { orbitYawStep } from '../render/camera-math';
import { FogOfWarPass } from '../render/fog/fog-of-war-pass';
import { groundHeightAt } from '../render/ground-height-at';
import type { PixelRenderer } from '../render/pixel-renderer';
import { WorldView } from '../render/world-view';
import { ALL_SEEN } from '../sim/sight';
import { clockTick } from './clock-tick';
import { GAME_CONFIG } from './game-config';
import { listen } from './listen';
import type { PageRenderer } from './page-renderer';
import { raiseShowcaseCastle } from './showcase-castle';
import type { LoadedWorld } from './world-assembler';
import type { WorldLoaderShape } from './world-loader';

/** The body class that fades the canvas in over the sky (see index.html). */
const READY_CLASS = 'backdrop-ready';

export class MenuBackdrop {
  private shown = false;
  /** The fiber making and drawing the showcase map; null before `start` and once stopped. */
  private fiber: Fiber.Fiber<void> | null = null;

  /** A backdrop drawing with `renderer`; with `reducedMotion` the camera stands still. */
  public constructor(
    private readonly renderer: PageRenderer,
    private readonly reducedMotion: boolean,
  ) {}

  /** True while a showcase world is on screen. */
  public get showing(): boolean {
    return this.shown;
  }

  /**
   * Makes the showcase map with `loader` and draws it until `stop`; a failure leaves the sky (and is logged). Calls
   * `onReady` once: when the first picture is drawn, the slowest step, or when there will be none. Call once, when the
   * start screen opens.
   */
  public start(loader: WorldLoaderShape, onReady: () => void = () => {}): void {
    const size = GAME_CONFIG.menuMapSize;
    const showcase = loader.load({ seed: GAME_CONFIG.menuSeed, width: size, height: size }, () => {}, 'raiders').pipe(
      Effect.flatMap((loaded) => this.play(loaded, onReady)),
      Effect.catch((error) => Effect.sync(() => console.info('Showcase map unavailable:', error))),
      // `play` ends by itself only when it shows nothing (no WebGL), and a failure ends here too.
      Effect.tap(() => Effect.sync(onReady)),
    );
    this.fiber = Effect.runFork(showcase);
  }

  /** Stops the showcase for good, also while its map is still being made. Call right before a game's world shows. */
  public readonly stop = (): void => {
    const fiber = this.fiber;
    this.fiber = null;
    if (fiber) Effect.runFork(Fiber.interrupt(fiber));
  };

  /**
   * Shows `loaded` and draws it every frame, following window resizes, until interrupted; then removes it and frees
   * its meshes. Calls `onDrawn` once the first picture is drawn. Ends at once, showing nothing, without WebGL. Run in the background while the start screen is up.
   */
  public play(loaded: LoadedWorld, onDrawn: () => void = () => {}): Effect.Effect<void> {
    return Effect.suspend(() => {
      let renderer: PixelRenderer;
      try {
        renderer = this.renderer.get();
      } catch {
        return Effect.void;
      }
      const view = new WorldView();
      const night = new FogOfWarPass(loaded.world.map, view.torchLights, false);
      const rig = new CameraRig(loaded.world.map.width, loaded.world.map.height);
      const onResize = (): void => {
        const size = renderer.resize();
        if (size) rig.setAspect(size.width / size.height);
      };
      const shown = Effect.acquireRelease(
        Effect.sync(() => this.show(loaded, view, rig)),
        () => Effect.sync(() => this.remove(view, night)),
      );
      const drawing = Effect.andThen(Effect.sync(onResize), this.frames(loaded, view, night, rig, renderer, onDrawn));
      return Effect.scoped(Effect.andThen(Effect.andThen(shown, listen(window, 'resize', onResize)), drawing));
    });
  }

  private show(loaded: LoadedWorld, view: WorldView, rig: CameraRig): void {
    const { menuCastle, menuCameraDistance, menuStartYaw, menuFocusShift } = GAME_CONFIG;
    raiseShowcaseCastle(loaded.world, menuCastle);
    view.showWorld(loaded.world, loaded.terrain);
    rig.focusOn(menuCastle.tx + 0.5, menuCastle.ty + 0.5, menuCameraDistance);
    rig.rotateBy(menuStartYaw);
    rig.shiftFocus(menuFocusShift);
    this.shown = true;
    document.body.classList.add(READY_CLASS);
  }

  private remove(view: WorldView, night: FogOfWarPass): void {
    this.shown = false;
    document.body.classList.remove(READY_CLASS);
    night.dispose();
    view.dispose();
  }

  /**
   * Draws a frame on every animation frame, never ending; interrupting it cancels the next frame. Calls `onDrawn` as the
   * second one starts: the first builds the shaders and holds up the page, and is over by then.
   */
  private frames(loaded: LoadedWorld, view: WorldView, night: FogOfWarPass, rig: CameraRig, renderer: PixelRenderer, onDrawn: () => void): Effect.Effect<never> {
    const { world } = loaded;
    return Effect.callback<never>(() => {
      let last: number | null = null;
      let frame = 0;
      let drawn = 0;
      const draw = (time: number): void => {
        if (drawn++ === 1) onDrawn();
        const dt = last === null ? 0 : (time - last) / 1000;
        last = time;
        rig.rotateBy(this.reducedMotion ? 0 : orbitYawStep(dt, GAME_CONFIG.menuOrbitSeconds));
        rig.followGround((x, z) => groundHeightAt(world.map, x, z), dt);
        view.look(rig.camera, rig.focusPoint, rig.viewDistance);
        // Read every frame, so dusk falls while the start screen stays open.
        const tick = clockTick(new Date());
        view.sky.hold(tick);
        view.update(world, 0);
        night.update(ALL_SEEN, dt, false, tick);
        renderer.render(view.scene, rig.camera, night);
        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
      return Effect.sync(() => cancelAnimationFrame(frame));
    });
  }
}
