// Player input for soldiers: with no build tool, a left click selects (Shift adds), a left drag draws a selection
// box, a right click orders the selection, a click on a building opens its panel, and Escape lets go of everything.
import * as THREE from 'three';
import type { Keyboard } from '../input/keyboard';
import type { NdcPoint, Pointer, PointerDrag } from '../input/pointer';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import type { BuildingInput } from './building-input';
import type { BuildController } from './build-controller';
import type { SelectionController } from './selection-controller';
import { type DrawnUnit, unitsInBox } from './unit-pick';
import type { TextPick } from '../i18n/messages';

const LEFT_BUTTON = 0;
const RIGHT_BUTTON = 2;

/** What selection input reads and acts on; Game owns all of it. */
export interface SelectionTargets {
  readonly selection: SelectionController;
  readonly buildings: BuildingInput;
  readonly builder: BuildController;
  /** True while clicks place soldiers in admin mode; they then select nothing. */
  readonly placing: () => boolean;
  readonly keyboard: Keyboard;
  readonly currentWorld: () => World;
  readonly camera: () => THREE.Camera;
  readonly tileUnderCursor: () => TileCoord | null;
  /** The tile a right click orders the soldiers to: the lit wall walk tile, else the tile under the cursor. */
  readonly orderTile: () => TileCoord | null;
  /** The enemy soldier under the cursor right now, or null. Ask before `orderTile`. */
  readonly aimedEnemy: (world: World) => UnitView | null;
  /** False when none of the selected soldiers can get where the cursor points. Ask after `aimedEnemy`. */
  readonly canGo: () => boolean;
  /** Where `unit` is drawn this frame, into `out`; false while no unit layer is shown. */
  readonly placeOf: (world: World, unit: UnitView, out: THREE.Vector3) => boolean;
  readonly onMessage: (text: TextPick) => void;
}

export class SelectionInput {
  private readonly box: HTMLDivElement;
  /** Where a left press with no build tool started (NDC); null otherwise. */
  private boxStart: NdcPoint | null = null;
  private boxing = false;
  /** Whether a build tool was chosen when the current right press began (that press only drops the tool). */
  private toolAtRightPress = false;

  /**
   * Listens on `pointer` and `keyTarget`, drawing the selection box over `canvas`. Create before `BuildInput`, so a
   * right press that drops a build tool is seen with the tool still chosen.
   */
  public constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly pointer: Pointer,
    keyTarget: EventTarget,
    private readonly targets: SelectionTargets,
  ) {
    this.box = (canvas.parentElement ?? document.body).appendChild(document.createElement('div'));
    this.box.className = 'select-box';
    this.box.hidden = true;
    pointer.onPress(this.onPress);
    pointer.onDrag(this.onDrag);
    pointer.onRelease(this.onRelease);
    pointer.onClick(this.onClick);
    pointer.onCancel(() => this.endBox());
    keyTarget.addEventListener('keydown', this.onKeyDown);
  }

  /** Lets go of the selection, the panel and any box; they belong to the old map. Call when a new map is loaded. */
  public resetForNewMap(): void {
    this.targets.selection.clear();
    this.targets.buildings.close();
    this.endBox();
  }

  private get noTool(): boolean {
    return this.targets.builder.tool === null && !this.targets.placing();
  }

  private get shift(): boolean {
    return this.targets.keyboard.isDown('ShiftLeft') || this.targets.keyboard.isDown('ShiftRight');
  }

  private readonly onPress = (button: number): void => {
    if (button === RIGHT_BUTTON) this.toolAtRightPress = !this.noTool;
    if (button !== LEFT_BUTTON || !this.noTool) return;
    this.boxStart = this.pointer.ndc;
    this.boxing = false;
  };

  private readonly onDrag = (drag: PointerDrag): void => {
    if (drag.button !== LEFT_BUTTON || !this.boxStart || !this.pointer.ndc) return;
    this.boxing = true;
    this.drawBox(this.boxStart, this.pointer.ndc);
  };

  private readonly onRelease = (button: number): void => {
    if (button !== LEFT_BUTTON) return;
    const { boxStart, boxing } = this;
    const end = this.pointer.ndc;
    this.endBox();
    if (!boxing || !boxStart || !end) return;
    const world = this.targets.currentWorld();
    this.targets.selection.select(world, unitsInBox(this.drawnSoldiers(world), this.targets.camera(), boxStart, end), this.shift);
  };

  private readonly onClick = (button: number): void => {
    const world = this.targets.currentWorld();
    const tile = this.targets.tileUnderCursor();
    if (button === RIGHT_BUTTON) {
      this.targets.buildings.close();
      const aimed = this.targets.aimedEnemy(world);
      const target = this.targets.orderTile() ?? aimed;
      if (this.toolAtRightPress || !target) return;
      if (!this.targets.canGo()) return this.targets.onMessage((m) => m.failures.cannotOrder);
      const result = this.targets.selection.orderAt(world, target, aimed);
      if (result && !result.ok) this.targets.onMessage((m) => result.reason === 'StructuresOnly' ? m.failures.reasons.StructuresOnly : m.failures.cannotOrder);
      return;
    }
    if (button !== LEFT_BUTTON || !this.noTool || !tile) return;
    const hit = this.targets.selection.clickAt(world, tile, this.shift);
    if (hit || !this.targets.buildings.openAt(world, tile)) this.targets.buildings.close();
  };

  private readonly onKeyDown = (e: Event): void => {
    if ((e as KeyboardEvent).code !== 'Escape') return;
    if (this.targets.selection.isEmpty && !this.targets.buildings.isOpen && !this.boxStart) return;
    e.preventDefault();
    this.endBox();
    this.targets.selection.clear();
    this.targets.buildings.close();
  };

  /** The home slot's living units and where they are drawn now. */
  private drawnSoldiers(world: World): DrawnUnit[] {
    const drawn: DrawnUnit[] = [];
    for (const unit of world.units()) {
      if (unit.owner !== world.homeSlot || unit.hitPoints <= 0) continue;
      const at = new THREE.Vector3();
      if (this.targets.placeOf(world, unit, at)) drawn.push({ id: unit.id, at });
    }
    return drawn;
  }

  /** Shows the selection box between NDC points `a` and `b`, in the canvas's CSS box. */
  private drawBox(a: NdcPoint, b: NdcPoint): void {
    const rect = this.canvas.getBoundingClientRect();
    const toX = (x: number): number => rect.left + ((x + 1) / 2) * rect.width;
    const toY = (y: number): number => rect.top + ((1 - y) / 2) * rect.height;
    const [x0, x1] = [toX(a.x), toX(b.x)].sort((p, q) => p - q);
    const [y0, y1] = [toY(a.y), toY(b.y)].sort((p, q) => p - q);
    Object.assign(this.box.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    this.box.hidden = false;
  }

  private endBox(): void {
    this.boxStart = null;
    this.boxing = false;
    this.box.hidden = true;
  }
}
