// The building panel's wiring: opening it for a clicked building, training from a Barracks' buttons, closing it when
// the building is gone.
import { OBJECT_KINDS } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitKind } from '../sim/unit-kind';
import type { World } from '../sim/world';
import { BuildingPanel } from '../ui/building-panel';
import type { CommandSender } from './command-sender';

/** Why `trainUnit` failed, as the player reads it. */
const TRAIN_FAILURE_TEXT: Record<string, string> = {
  NotEnoughResources: 'not enough food or wood',
  NoSoldierRoom: 'no room for more soldiers: build another barracks',
  QueueFull: 'the queue is full',
};

export class BuildingInput {
  private readonly panel: BuildingPanel;
  /** The building the panel shows; null while closed. */
  private buildingId: number | null = null;

  /** Builds the panel in `parent`; `currentWorld` gives the world shown, `onMessage` tells the player of failures, `send` carries training commands. */
  public constructor(
    parent: HTMLElement,
    private readonly currentWorld: () => World,
    private readonly onMessage: (text: string) => void,
    private readonly send: CommandSender,
  ) {
    this.panel = new BuildingPanel(parent, (kind) => this.train(kind), () => this.close());
  }

  /** True while the panel is open. */
  public get isOpen(): boolean {
    return this.buildingId !== null;
  }

  /** Opens the panel for the building on `tile` of `world`; false (nothing opened) when there is none (or a tree). */
  public openAt(world: World, tile: TileCoord): boolean {
    const object = world.objectAt(tile.tx, tile.ty);
    if (!object || OBJECT_KINDS[object.kind].hitPoints === 0) return false;
    this.buildingId = object.id;
    this.panel.show(object.kind);
    this.update(world);
    return true;
  }

  /** Closes the panel. */
  public close(): void {
    this.buildingId = null;
    this.panel.hide();
  }

  /** Refreshes the open panel from `world`, closing it when its building is gone. Call once per frame. */
  public update(world: World): void {
    if (this.buildingId === null) return;
    const object = world.objectById(this.buildingId);
    if (!object) return this.close();
    const enemy = object.owner !== world.homeSlot;
    const queue = enemy ? null : world.trainingQueue(object.id);
    this.panel.update({
      info: {
        kind: object.kind,
        hitPoints: world.buildingHitPoints(object.id),
        production: enemy ? null : world.productionState(object.id),
        population: world.population,
        soldiers: world.soldiers,
        enemy,
      },
      training: queue ? { queue, soldiers: world.soldiers, economy: world.economy } : null,
    });
  }

  private train(kind: UnitKind): void {
    if (this.buildingId === null) return;
    const result = this.send(this.currentWorld(), { type: 'trainUnit', barracksId: this.buildingId, unitKind: kind });
    if (!result.ok) this.onMessage(`Cannot train: ${TRAIN_FAILURE_TEXT[result.reason] ?? result.reason}`);
  }
}
