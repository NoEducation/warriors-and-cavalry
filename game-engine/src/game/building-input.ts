// The building panel's wiring: opening it for a clicked building, training from a Barracks' buttons, closing it when
// the building is gone.
import { keepUpgradeCost } from '../sim/keep-config';
import { keepStage } from '../sim/keep-stage';
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitKind } from '../sim/unit-kind';
import type { WorldCommand } from '../sim/world-command';
import type { World } from '../sim/world';
import { BuildingPanel, type KeepUpgradeView, type RepairView } from '../ui/building-panel';
import type { CommandSender } from './command-sender';
import type { TextPick } from '../i18n/messages';
import { commandFailureText } from './failure-text';
import type { TextScope } from '../i18n/text-scope';

export class BuildingInput {
  private readonly panel: BuildingPanel;
  /** The building the panel shows; null while closed. */
  private buildingId: number | null = null;

  /** Builds the panel in `parent`; `currentWorld` gives the world shown, `onMessage` tells the player of failures, `send` carries training commands; words are bound in `texts`; only buildings the current `sight` sees open. */
  public constructor(
    parent: HTMLElement,
    private readonly currentWorld: () => World,
    private readonly onMessage: (text: TextPick) => void,
    private readonly send: CommandSender,
    texts: TextScope,
    private readonly sight: () => Sight = () => ALL_SEEN,
  ) {
    this.panel = new BuildingPanel(parent, texts, (kind) => this.train(kind), (id) => this.cancel(id), () => this.close(), () => {
      if (this.buildingId !== null) this.submit({ type: 'upgradeKeep', objectId: this.buildingId });
    }, () => {
      if (this.buildingId !== null) this.submit({ type: 'repair', objectId: this.buildingId });
    });
  }

  /** True while the panel is open. */
  public get isOpen(): boolean {
    return this.buildingId !== null;
  }

  /** Opens the panel for the building on `tile` of `world`; false (nothing opened) when there is none (or a tree). */
  public openAt(world: World, tile: TileCoord): boolean {
    const object = world.objectAt(tile.tx, tile.ty);
    if (!object || OBJECT_KINDS[object.kind].hitPoints === 0 || !this.sight().seesObject(object)) return false;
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

  /** Refreshes the open panel from `world`, closing it when its building is gone or out of sight. Call once per frame. */
  public update(world: World): void {
    if (this.buildingId === null) return;
    const object = world.objectById(this.buildingId);
    if (!object || !this.sight().seesObject(object)) return this.close();
    const enemy = object.owner !== world.homeSlot;
    const research = world.researchOf(world.homeSlot);
    const queue = enemy ? null : world.trainingQueue(object.id);
    this.panel.update({
      info: {
        kind: object.kind,
        level: object.level,
        stage: keepStage(object),
        gothicReady: research?.gothicKeep,
        hitPoints: world.buildingHitPoints(object.id),
        production: enemy ? null : world.productionState(object.id),
        workerWait: enemy ? null : world.workerWaits.get(object.id),
        population: world.population,
        soldiers: world.soldiers,
        enemy,
      },
      upgrade: enemy ? null : this.upgradeOf(world, object),
      repair: enemy ? null : this.repairOf(world, object),
      training: queue ? { building: object.kind, queue, queued: world.queuedSoldiers, soldiers: world.soldiers, economy: world.economy, canTrain: (kind) => research?.canTrain(kind) ?? true } : null,
    });
  }

  /** The upgrade the Keep `object` can get now; null for other buildings, in the opening, and before its research. */
  private upgradeOf(world: World, object: MapObject): KeepUpgradeView | null {
    const stage = keepStage(object);
    const cost = object.kind === ObjectKind.Keep ? keepUpgradeCost(stage) : null;
    if (!cost || (world.opening && world.opening.phase !== 'playing')) return null;
    const gothic = stage === 1;
    if (gothic && !world.researchOf(world.homeSlot)?.gothicKeep) return null;
    return { cost, affordable: world.economy.canAfford(cost), gothic };
  }

  /** What the Repair button of the own building `object` shows now. */
  private repairOf(world: World, object: MapObject): RepairView {
    const check = world.canRepair(object.id);
    if (!check.ok) return { cost: null, affordable: false, enemyNearby: check.reason === 'EnemyNearby' };
    return { cost: check.cost, affordable: world.economy.canAfford(check.cost), enemyNearby: false };
  }

  private train(kind: UnitKind): void {
    if (this.buildingId === null) return;
    this.submit({ type: 'trainUnit', barracksId: this.buildingId, unitKind: kind });
  }

  private cancel(entryId: number): void {
    if (this.buildingId === null) return;
    this.submit({ type: 'cancelTraining', barracksId: this.buildingId, entryId });
  }

  private submit(command: WorldCommand): void {
    const world = this.currentWorld();
    const result = this.send(world, command);
    if (!result.ok) this.onMessage(commandFailureText(world, command, result.reason));
  }
}
