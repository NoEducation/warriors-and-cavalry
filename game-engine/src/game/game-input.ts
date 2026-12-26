// The player's input: keyboard, pointer and canvas events, turned into building, hover, camera and time actions.
import { Keyboard } from '../input/keyboard';
import { Pointer } from '../input/pointer';
import type { CameraRig } from '../render/camera-rig';
import type { TargetMarks } from '../render/target-marks';
import type { PlacementGhost } from '../render/placement-ghost';
import type { TileHighlight } from '../render/tile-highlight';
import { TilePicker } from '../render/tile-picker';
import type { WallLineGhost } from '../render/wall-line-ghost';
import type { WallTargetHighlight } from '../render/wall-target-highlight';
import type * as THREE from 'three';
import type { Sight } from '../sim/sight';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import type { Hud } from '../ui/hud';
import { ActionMenu } from '../ui/action-menu';
import { SelectionSummary } from '../ui/selection-summary';
import { AdminInput } from './admin-input';
import { ArmyInput } from './army-input';
import { BuildingInput } from './building-input';
import { BuildController } from './build-controller';
import { BuildInput, type MapClickTarget } from './build-input';
import { CameraDragInput } from './camera-drag-input';
import type { CommandSender } from './command-sender';
import { EnemyHover } from './enemy-hover';
import { GAME_CONFIG } from './game-config';
import { MoveHover } from './move-hover';
import { SelectionController, type SoldierVoice } from './selection-controller';
import { SelectionInput } from './selection-input';
import type { SimulationRunner } from './simulation-runner';
import { TechnologyInput } from './technology-input';
import { TileHover } from './tile-hover';
import { TimeInput } from './time-input';
import { WallTargetHover } from './wall-target-hover';
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** What the input acts on. Game owns all of it; `currentWorld` returns the world shown right now. */
export interface GameInputTargets {
  readonly hud: Hud;
  /** Where the input's widgets bind their words. */
  readonly texts: TextScope;
  readonly highlight: TileHighlight;
  readonly ghost: PlacementGhost;
  readonly wallGhost: WallLineGhost;
  readonly wallTarget: WallTargetHighlight;
  readonly marks: TargetMarks;
  readonly rig: CameraRig;
  readonly runner: SimulationRunner;
  readonly currentWorld: () => World;
  /** What the player sees of that world right now. */
  readonly sight: () => Sight;
  /** Sends the player's commands to the world through the command inbox. */
  readonly send: CommandSender;
  /** Where `unit` is drawn this frame, into `out`; false while no unit layer is shown. */
  readonly placeOf: (world: World, unit: UnitView, out: THREE.Vector3) => boolean;
  /** The same for a unit the player sees; false for one hidden by the fog or inside a tower. */
  readonly shownAt: (world: World, unit: UnitView, out: THREE.Vector3) => boolean;
  /** Gives the selected soldiers a voice. */
  readonly speak: SoldierVoice;
  /** The fog as admin mode reads and lifts it; null where there is no admin mode (production builds, online matches). */
  readonly admin: { readonly mapShown: () => boolean; readonly showMap: () => void } | null;
}

export class GameInput {
  /** Held keys; the camera reads them every frame. */
  public readonly keyboard = new Keyboard(window);
  /** Updates the ghosts, highlight and HUD lines; call its `update` every frame. */
  public readonly tileHover: TileHover;
  /** Shows the spots on the wall, tower or keep under the cursor while soldiers are selected; call its `update` every frame after `tileHover`. */
  public readonly wallTargetHover: WallTargetHover;
  /** Lights the enemy a right click would attack; call its `update` every frame after the world view's. */
  public readonly enemyHover: EnemyHover;
  /** Shows where a right click sends the soldiers; call its `update` every frame after `enemyHover`. */
  public readonly moveHover: MoveHover;
  /** The build bar and build keys; shows which buildings can be paid. */
  public readonly buildInput: BuildInput;
  /** The selected soldiers; the selection rings read it every frame. */
  public readonly selection: SelectionController;
  /** The building panel (with a Barracks' training buttons); refresh it every frame. */
  public readonly buildings: BuildingInput;
  /** The technology tree; refresh it every frame. */
  public readonly technology: TechnologyInput;
  /** The army summary; refresh it every frame. */
  public readonly army: ArmyInput;
  /** Admin mode; refresh it every frame. Null where there is none. */
  public readonly admin: AdminInput | null;
  private readonly selectionInput: SelectionInput;
  private readonly selectionSummary: SelectionSummary;
  private readonly cameraDragInput: CameraDragInput;
  private readonly timeInput: TimeInput;

  /** Listens on `canvas`, the build bar in `buildBarRoot` and `window`, acting on `targets`. Create once at setup. */
  public constructor(
    canvas: HTMLCanvasElement,
    buildBarRoot: HTMLElement,
    private readonly targets: GameInputTargets,
  ) {
    const pointer = new Pointer(canvas);
    const { hud, highlight, ghost, wallGhost, rig, runner } = targets;
    const message = (text: TextPick): void => hud.showMessage(text, GAME_CONFIG.messageSeconds);
    this.selection = new SelectionController(targets.send, targets.speak, (text) =>
      hud.showMessage(text, GAME_CONFIG.messageSeconds, true),
      targets.sight,
    );
    const builder = new BuildController(message, targets.send, targets.sight);
    const picker = new TilePicker();
    this.tileHover = new TileHover(pointer, picker, highlight, ghost, wallGhost, hud, builder, targets.sight);
    const placing = (): boolean => this.admin?.placing ?? false;
    const commanded = (): readonly number[] => (builder.tool === null && !placing() ? this.selection.selected : []);
    this.wallTargetHover = new WallTargetHover(pointer, picker, targets.wallTarget, highlight, commanded, targets.sight);
    const orderTile = (): TileCoord | null => this.wallTargetHover.target ?? this.mapClickTarget().tile;
    this.enemyHover = new EnemyHover({
      pointer, marks: targets.marks, outline: highlight, wallHighlight: targets.wallTarget, commanded, orderTile,
      shownAt: targets.shownAt, sight: targets.sight, onAim: (aiming) => canvas.classList.toggle('aiming', aiming),
    });
    this.moveHover = new MoveHover({
      outline: highlight, wallHighlight: targets.wallTarget, commanded, orderTile, sight: targets.sight,
      attacking: () => this.enemyHover.attacking, onBlocked: (blocked) => canvas.classList.toggle('blocked', blocked),
    });
    const parent = canvas.parentElement ?? document.body;
    this.technology = new TechnologyInput(parent, window, targets.currentWorld, message, targets.send, targets.texts);
    this.buildings = new BuildingInput(parent, targets.currentWorld, message, targets.send, targets.texts, targets.sight);
    this.selectionSummary = new SelectionSummary(parent, targets.texts, (stance) => {
      const result = this.selection.setStance(targets.currentWorld(), stance);
      if (result && !result.ok) message((m) => m.failures.cannotOrder);
    });
    // Before BuildInput, so a right press that drops a build tool is seen with the tool still chosen.
    this.selectionInput = new SelectionInput(canvas, pointer, window, {
      selection: this.selection,
      buildings: this.buildings,
      builder,
      placing,
      keyboard: this.keyboard,
      currentWorld: targets.currentWorld,
      camera: () => rig.camera,
      tileUnderCursor: () => this.mapClickTarget().tile,
      orderTile,
      // Looks again at the click, which may come before the next frame on a slow machine.
      aimedEnemy: (world) => {
        this.wallTargetHover.update(rig.camera, world);
        this.enemyHover.update(rig.camera, world);
        this.moveHover.update(world);
        return this.enemyHover.aimed(world);
      },
      canGo: () => !this.moveHover.blocked,
      placeOf: targets.placeOf,
      onMessage: message,
    });
    const actions = new ActionMenu(parent, targets.texts, {
      onTechnology: () => this.technology.show(),
      onArmy: () => this.army.toggle(),
      onDemolish: () => this.buildInput.toggleDemolish(),
    });
    this.buildInput = new BuildInput(builder, buildBarRoot, window, pointer, () => this.mapClickTarget(), targets.texts, actions);
    // After the others, so Escape first drops the tool and the selection.
    this.army = new ArmyInput(parent, window, targets.currentWorld, targets.texts, (open) => actions.setArmyOpen(open));
    this.admin = targets.admin && new AdminInput(parent, pointer, window, targets.texts, {
      ...targets.admin,
      currentWorld: targets.currentWorld,
      builder,
      dropTool: () => this.buildInput.dropTool(),
      placeTile: () => (pointer.ndc && picker.pickWallTop(pointer.ndc, rig.camera, targets.currentWorld())) ?? this.mapClickTarget().tile,
      onMessage: message,
    });
    this.cameraDragInput = new CameraDragInput(pointer, rig);
    this.timeInput = new TimeInput(window, runner);
    this.listenToCanvas(canvas);
  }

  /** Drops input state that belongs to the old map (a wall drag, the selection, the building panel). Call on a new map. */
  public resetForNewMap(): void {
    this.buildInput.resetForNewMap();
    this.selectionInput.resetForNewMap();
    this.wallTargetHover.reset();
    this.enemyHover.reset();
    this.moveHover.reset();
    this.closePanels();
  }

  /** Closes the technology tree and the army summary. Call on a new map and when the match ends. */
  public closePanels(): void {
    this.technology.close();
    this.army.close();
  }

  /** Forgets dead selected soldiers and shows how many of each kind are selected. Call once per frame, after ticking. */
  public showSelection(world: World): void {
    this.selection.prune(world);
    this.selectionSummary.update(this.selection.counts(world), this.selection.stance(world));
  }

  /** Mouse wheel zooms; the browser's context menu is suppressed so right-click can deselect the build tool. */
  private listenToCanvas(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private mapClickTarget(): MapClickTarget {
    const world = this.targets.currentWorld();
    return { world, tile: this.tileHover.tileUnderCursor(this.targets.rig.camera, world.map) };
  }

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.targets.rig.zoom(e.deltaY);
  };
}
