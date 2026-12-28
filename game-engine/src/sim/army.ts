// Every soldier and raider: training at the Barracks, their orders, and one tick of fighting.
import type { ArmySkills } from './army-skills';
import { firstAccessTile } from './access-order';
import { livingUnitsOf } from './living-units-of';
import type { ArmyHost } from './army-host';
import { ArmyOrders } from './army-orders';
import type { MoveSpot } from './move-spot';
import { Battlefield, type FlyingRock } from './battlefield';
import { Breach } from './breach';
import type { MapObject } from './map-object';
import { OBJECT_KINDS, ObjectKind } from './object-kind';
import { RAID_STRENGTHS, type RaidStrength } from './raid-strength';
import { RESOURCE_KINDS } from './resource-kind';
import { RaidSchedule, type RaidView, waveArchers, waveEvent, waveSize } from './raid-schedule';
import { RaidSpawner } from './raid-spawner';
import { RaiderBrain } from './raider-brain';
import { SoldierBrain } from './soldier-brain';
import { StanceBrain } from './stance-brain';
import { StepWalker } from './step-walker';
import { Training, type TrainingQueueView } from './training';
import { Unit } from './unit';
import { type Owner, RAIDERS } from './owner';
import { trainedAt, UnitKind, UNIT_KINDS } from './unit-kind';
import type { UnitView } from './unit-view';
import { UnitWalks } from './unit-walks';
import type { CommandFailure, OrderCommand, OrderSuccess, StanceCommand, TrainingCommand, TrainUnitSuccess } from './world-command';

/** Soldier totals for the UI: one slot's living soldiers, and the soldier limit. */
export interface SoldierSummary {
  readonly count: number;
  readonly room: number;
}

export class Army {
  /** Units by id; ids only increase, so insertion order is ascending id order. */
  private readonly byId = new Map<number, Unit>();
  private readonly training = new Training();
  private readonly field: Battlefield;

  /** Projectiles still in flight. */
  public get rocks(): readonly FlyingRock[] {
    return this.field.rocks;
  }

  private readonly orders: ArmyOrders;
  private readonly soldierBrain: SoldierBrain;
  private readonly raiderBrain: RaiderBrain;
  /** Standing buildings raiders may attack, by id (ascending). */
  private readonly buildings = new Map<number, MapObject>();
  private readonly raids: RaidSchedule;
  private readonly waveOf = new Map<number, number>();
  private deployment = 0;
  private readonly waveSizes = new Map<number, number>();
  public clearedWaves = 0;
  private readonly spawner: RaidSpawner;
  /** True while a raider's strike is wrecking a building, so the loss of the last Keep counts as a defeat. */
  private wrecking = false;
  /** True while the opening holds the raids back: a Keep being built does not start the raid timer. */
  private raidsHeld = false;
  /** True when the match has no raids: the raid timer never starts. */
  private raidsOff = false;
  private nextId = 1;

  /** The army of `world`, its raids as strong as `raidStrength` (default: medium). Create once per world. */
  public constructor(private readonly world: ArmyHost, raidStrength: RaidStrength = RAID_STRENGTHS.medium) {
    this.raids = new RaidSchedule(raidStrength);
    const walker = new StepWalker(world.map.width, world.map.height, (tx, ty) => world.walkClass(tx, ty));
    const field = new Battlefield(world, this.byId, (id, amount, hardness) => this.wreck(id, amount, hardness));
    this.field = field;
    const walks = new UnitWalks(world, walker, field);
    this.orders = new ArmyOrders(world, this.byId);
    const breach = new Breach(world, walker);
    this.soldierBrain = new SoldierBrain(field, walks, breach, new StanceBrain(field, walks, this.buildings));
    const ground = { units: this.byId, buildings: this.buildings };
    this.raiderBrain = new RaiderBrain(field, walks, breach, ground);
    this.spawner = new RaidSpawner(world, walks.raiderWalkClass, breach);
  }

  /** Every unit in ascending id order (dead ones only until the end of the tick that killed them). */
  public units(): Iterable<UnitView> {
    return this.byId.values();
  }

  /** The unit `id`, or undefined. */
  public unitById(id: number): UnitView | undefined {
    return this.byId.get(id);
  }

  /** The id the next unit will get; for the checksum. */
  public get nextUnitId(): number {
    return this.nextId;
  }

  /** `owner`'s living soldiers and the soldier limit. */
  public soldiersOf(owner: Owner): SoldierSummary {
    return { count: livingUnitsOf(this.byId.values(), owner), room: this.world.soldierLimit(owner) };
  }

  /** Recruits across all queues of this owner. */
  public queuedOf(owner: Owner): number { return this.training.queuedOf(owner); }

  /** The queue of Barracks `objectId`; null when it is not a standing Barracks. */
  public trainingQueue(objectId: number): TrainingQueueView | null {
    return this.training.queue(objectId);
  }

  /** Every Barracks' queue in ascending id order; for the checksum. */
  public trainingQueues(): Iterable<readonly [number, TrainingQueueView]> {
    return this.training.all();
  }

  /** Call for every object added to the world. */
  public buildingAdded(object: MapObject): void {
    if (OBJECT_KINDS[object.kind].hitPoints > 0) this.buildings.set(object.id, object);
    if (object.kind === ObjectKind.Keep && !this.raidsHeld && !this.raidsOff) this.raids.keepBuilt();
    this.training.buildingAdded(object);
  }

  /** Call when research has improved the standing building `object`: a Barracks trains at its new pace. */
  public buildingImproved(object: MapObject): void {
    if (this.buildings.has(object.id)) this.buildings.set(object.id, object);
    this.training.buildingImproved(object);
  }

  /** Holds the raids back: from now until `releaseRaids`, building a Keep does not start the raid timer. */
  public holdRaids(): void {
    this.raidsHeld = true;
  }

  /** Turns the raids off for good: neither a Keep built nor `releaseRaids` starts the raid timer. Call for a match without raids. */
  public disableRaids(): void {
    this.raidsOff = true;
  }

  /** Lets the raids come again; starts the raid timer at once when a Keep stands. Call when the opening ends. */
  public releaseRaids(): void {
    this.raidsHeld = false;
    if (this.keep() && !this.raidsOff) this.raids.keepBuilt();
  }

  /** Call for every object removed from the world. */
  public buildingRemoved(object: MapObject): void {
    this.buildings.delete(object.id);
    if (object.kind === ObjectKind.Keep && !this.keep()) this.raids.keepLost(this.wrecking);
    this.training.buildingRemoved(object);
  }

  /** Adds a unit at its owner's researched level without any rule or cost; for setting up worlds (tests, scenarios). */
  public spawn(owner: Owner, kind: UnitKind, tx: number, ty: number): Unit {
    const unit = new Unit(this.nextId++, owner, kind, tx, ty, this.world.unitLevel(owner, kind), this.world.armySkills(owner));
    this.byId.set(unit.id, unit);
    return unit;
  }

  /** Takes every soldier of `owner` off the map, not counted as losses. Call when its castle has fallen and the match goes on. */
  public disband(owner: Owner): void {
    for (const unit of this.byId.values()) if (unit.owner === owner) this.byId.delete(unit.id);
  }

  /** Raises `owner`'s living soldiers of `kind` to `level`. Call when a technology is finished. */
  public improve(kind: UnitKind, level: number, owner: Owner): void {
    for (const unit of this.byId.values()) if (unit.owner === owner && unit.kind === kind && unit.alive) unit.improve(level, unit.skills);
  }

  /** Teaches all of `owner`'s living soldiers `skills`. Call when a technology for the whole army is finished. */
  public teach(skills: ArmySkills, owner: Owner): void {
    for (const unit of this.byId.values()) if (unit.owner === owner && unit.alive) unit.improve(unit.level, skills);
  }

  /**
   * Queues a soldier or cancels one and returns its cost up to storage capacity. A Barracks of another slot is `NotYours`; the soldier room counts only `slot`'s soldiers and queues.
   */
  public train(command: TrainingCommand, slot: Owner): TrainUnitSuccess | CommandFailure {
    const { barracksId } = command;
    const { training } = this;
    const building = this.world.objectById(barracksId);
    if (!building) return { ok: false, reason: 'UnknownObject' };
    if (!training.isBarracks(barracksId)) return { ok: false, reason: 'NotABarracks' };
    if (training.ownerOf(barracksId) !== slot) return { ok: false, reason: 'NotYours' };
    if (command.type === 'cancelTraining') {
      const kind = training.cancel(barracksId, command.entryId);
      if (kind === undefined) return { ok: false, reason: 'RecruitGone' };
      const economy = this.world.economyOf(slot)!;
      for (const resource of RESOURCE_KINDS) economy.add(resource, UNIT_KINDS[kind].cost[resource]);
      return { ok: true, queued: training.queue(barracksId)!.entries.length };
    }
    const { unitKind } = command;
    if (unitKind === UnitKind.Berserker || trainedAt(unitKind) !== building.kind) return { ok: false, reason: 'NotABarracks' };
    if (!this.world.canTrain(slot, unitKind)) return { ok: false, reason: 'NotResearched' };
    if (!training.hasQueueRoom(barracksId)) return { ok: false, reason: 'QueueFull' };
    const soldiers = livingUnitsOf(this.byId.values(), slot) + training.queuedOf(slot);
    if (soldiers >= this.world.soldierLimit(slot)) return { ok: false, reason: 'NoSoldierRoom' };
    if (!this.world.economyOf(slot)?.spend(UNIT_KINDS[unitKind].cost)) return { ok: false, reason: 'NotEnoughResources' };
    return { ok: true, queued: this.training.enqueue(barracksId, unitKind) };
  }

  /** Gives `slot`'s soldiers a `move` or `attack` order; see `ArmyOrders.apply`. */
  public order(command: OrderCommand, slot: Owner): OrderSuccess | CommandFailure {
    return this.orders.apply(command, slot);
  }

  /** Changes how `slot`'s soldiers behave on their own; see `ArmyOrders.setStance`. */
  public setStance(command: StanceCommand, slot: Owner): OrderSuccess | CommandFailure {
    return this.orders.setStance(command, slot);
  }

  /** Where a move order to (tx, ty) would send `slot`'s soldiers `unitIds`; see `ArmyOrders.moveSpots`. */
  public moveSpots(unitIds: readonly number[], tx: number, ty: number, slot: Owner): MoveSpot[] {
    return this.orders.moveSpots(unitIds, tx, ty, slot);
  }

  /** Terminal raid result without counting units. */
  public get keepFallen(): boolean { return this.raids.keepFallen; }

  /** The raid timer, the Keep's fall and the raiders alive. */
  public get raidView(): RaidView {
    const { wave, ticksToNextWave, keepFallen } = this.raids;
    return { wave, ticksToNextWave, keepFallen, raidersAlive: livingUnitsOf(this.byId.values(), RAIDERS) };
  }

  /**
   * Advances one tick: training, the raid timer (a due wave appears), then every living unit in ascending id order,
   * then the dead are removed.
   */
  public tick(): void {
    this.field.landRocks();
    this.training.tick((barracks, kind, owner) => this.stepOut(barracks, kind, owner));
    const wave = this.raids.tick();
    if (wave > 0) this.sendWave(wave);
    for (const unit of this.byId.values()) {
      if (!unit.alive) continue;
      // Negative wait ticks reserve the assembly phase before normal AI retries.
      if (unit.owner === RAIDERS && unit.waitTicks < 0) {
        unit.waitTicks++;
        continue;
      }
      unit.countDown();
      if (unit.owner !== RAIDERS) this.soldierBrain.tick(unit);
      else this.raiderBrain.tick(unit);
    }
    this.removeDead();
  }

  /** Deploy connected groups, falling back to one approach on constrained maps. */
  private sendWave(wave: number): void {
    const keep = this.keep();
    const tile = keep ? this.spawner.tileFor(keep, wave) : null;
    if (!tile || !keep) return;
    const strength = this.raids.strength;
    const archers = waveArchers(wave, strength);
    const size = waveSize(wave, strength);
    const deployment = ++this.deployment;
    this.waveSizes.set(deployment, size);
    const event = waveEvent(wave);
    const flank = event === 'pincer' ? this.spawner.tileFor(keep, wave, tile) : null;
    const fronts = flank ? [tile, flank] : [tile];
    for (const [index, anchor] of fronts.entries()) {
      const count = Math.floor((size + index) / fronts.length);
      const bows = Math.floor((archers + index) / fronts.length);
      const ranks = this.spawner.ranks(anchor, count);
      for (let i = 0; i < count; i++) {
        const pos = ranks[i % ranks.length];
        const melee = event !== 'raid' || i % 3 === 0 ? UnitKind.Berserker : UnitKind.Spearman;
        const unit = this.spawn(RAIDERS, i >= count - bows ? UnitKind.Archer : melee, pos.tx, pos.ty);
        this.waveOf.set(unit.id, deployment);
        unit.waitTicks = -80 - Math.floor(i * 20 / count);
      }
    }
  }

  /** The lowest-id standing Keep, or null. */
  private keep(): MapObject | null {
    for (const building of this.buildings.values()) if (building.kind === ObjectKind.Keep) return building;
    return null;
  }

  /** A raider's strike on building `id`: a Keep it wrecks this way counts as fallen. */
  private wreck(id: number, amount: number, hardness: number): void {
    this.wrecking = true;
    try {
      this.world.damageBuilding(id, amount, hardness);
    } finally {
      this.wrecking = false;
    }
  }

  /** A finished soldier of `owner` steps out on the Barracks' first free access tile; false when there is none. */
  private stepOut(barracks: MapObject, kind: UnitKind, owner: Owner): boolean {
    const tile = firstAccessTile(this.world, barracks);
    if (!tile) return false;
    this.spawn(owner, kind, tile.tx, tile.ty);
    return true;
  }

  public readonly losses = new Map<number, number>();

  /** Removes the units and peasants killed this tick, in ascending id order. */
  private removeDead(): void {
    for (const unit of this.byId.values()) if (!unit.alive) {
      const wave = this.waveOf.get(unit.id);
      if (wave !== undefined) {
        this.waveOf.delete(unit.id);
        const left = this.waveSizes.get(wave)! - 1;
        if (left) this.waveSizes.set(wave, left);
        else {
          this.waveSizes.delete(wave);
          this.clearedWaves++;
        }
      }
      this.losses.set(unit.owner, (this.losses.get(unit.owner) ?? 0) + 1);
      this.byId.delete(unit.id);
    }
    this.world.removeDeadPeasants();
  }
}
