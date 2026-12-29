import type { BuildingLimits } from './building-limits';
// The simulation state: a map, the objects standing on it and the camp's economy, changed only through commands.
import { AdminCommands } from './admin-commands';
import type { AdminCommand, AdminResult } from './admin-command';
import type { AnimalKind } from './animal-kind';
import type { AnimalView } from './animal-view';
import type { FlyingRock } from './battlefield';
import { Army, type SoldierSummary } from './army';
import type { MoveSpot } from './move-spot';
import { Economy, ECONOMY_CONFIG, type EconomyView } from './economy';
import type { GameMap } from './game-map';
import type { MapObject } from './map-object';
import type { HappinessView } from './happiness';
import type { JobDangerView } from './job-danger';
import { OBJECT_KINDS, ObjectKind } from './object-kind';
import type { HomeArea } from './home-area';
import { Listeners } from './listeners';
import { MatchRules } from './match-rules';
import type { Level } from './level';
import type { MatchSetup } from './match-setup';
import type { OpeningView } from './opening';
import { type CaptureHold, Captures } from './captures';
import { ObjectIndex } from './object-index';
import { ObjectLifecycle } from './object-lifecycle';
import type { PeasantView } from './peasant-view';
import type { PopulationSummary } from './population';
import type { ProductionState } from './production';
import type { WorkerWait } from './worker-forecast';
import { isWorldCommand } from './command-schema';
import type { RaidView } from './raid-schedule';
import { RAID_STRENGTHS } from './raid-strength';
import { Realms } from './realms';
import type { ResearchView } from './research';
import { Repairs } from './repairs';
import { Researches } from './researches';
import { type HitPoints, Structures } from './structures';
import { Stumps } from './stumps';
import { TreeFelling } from './tree-felling';
import type { TileCoord } from './tile-coord';
import type { TrainingQueueView } from './training';
import { isPlayerSlot, type Owner } from './owner';
import type { UnitKind } from './unit-kind';
import type { UnitView } from './unit-view';
import type { WalkClass } from './walk-rules';
import { WallBuilder, type WallLinePreview } from './wall-builder';
import type { WallKind } from './wall-kind';
import { Wildlife } from './wildlife';
import { WorldArmyHost } from './world-army-host';
import {
  type CommandFailure,
  type CommandResult,
  type ObjectCommand,
  type ObjectCommandResult,
  type PlacementCheck,
  type RepairCheck,
  type WorldChange,
  type OutcomeView,
  type WorldCommand,
} from './world-command';

export class World {
  private readonly index: ObjectIndex;
  private readonly listeners = new Listeners<WorldChange>();
  private readonly realms: Realms;
  private readonly lifecycle: ObjectLifecycle;
  private readonly walls: WallBuilder;
  private readonly repairs: Repairs;
  private readonly stumps = new Stumps();
  private readonly structures = new Structures();
  private readonly felling: TreeFelling;
  private readonly army: Army;
  private readonly researches: Researches;
  private readonly admin: AdminCommands;
  private readonly wildlife: Wildlife;
  private readonly match: MatchRules;
  private readonly captures = new Captures(this);
  private readonly raidLevelOfMatch: Level;
  private ticks = 0;

  /**
   * Creates a world with no objects on `map`, holding `economyState` (by default the usual start amounts), under the
   * match `setup` (players, home areas, openings and whether raiders come); without one (null), only slot 0 plays
   * and building is not restricted to areas. Throws a RangeError for an unsound setup (see `checkMatchSetup`).
   */
  public constructor(
    public readonly map: GameMap,
    private readonly economyState: Economy = new Economy(),
    setup: MatchSetup | null = null,
  ) {
    this.match = new MatchRules(setup);
    this.raidLevelOfMatch = setup?.raidStrength ?? 'medium';
    this.index = new ObjectIndex(map);
    const { players, homeSlot } = this.match;
    const otherStart = setup?.startAmounts ?? ECONOMY_CONFIG.startAmounts;
    this.realms = new Realms(this, players, homeSlot, economyState, otherStart);
    const { index, structures, realms, stumps, listeners, match } = this;
    const destroy = (object: MapObject): void => {
      const mood = realms.ownerOf(object)?.population.happiness;
      if (object.kind === ObjectKind.Hovel) mood?.change(-8);
      if (OBJECT_KINDS[object.kind].production) mood?.change(-3);
      this.lifecycle.remove(object);
    };
    this.army = new Army(
      new WorldArmyHost(this, { index, structures, realms, destroy }),
      RAID_STRENGTHS[this.raidLevelOfMatch],
    );
    const followers = { index, realms, structures, army: this.army, stumps, listeners, match };
    this.lifecycle = new ObjectLifecycle(map, followers);
    this.repairs = new Repairs(followers);
    this.researches = new Researches(realms, this.lifecycle, this.army);
    this.admin = new AdminCommands(this, realms, this.researches, this.army);
    this.walls = new WallBuilder(this.lifecycle, realms, this.repairs);
    this.felling = new TreeFelling(index, this.lifecycle, stumps, listeners);
    this.wildlife = new Wildlife(this);
    if (setup?.raids) this.army.holdRaids();
    else if (setup) this.army.disableRaids();
  }

  /** Read-only view of `economyState`: resource amounts and capacities, changed only through `apply` and `tick`. */
  public get economy(): EconomyView {
    return this.economyState;
  }

  /** Observe local workplace credits until unsubscribed. */
  public onDeposit(listener: (id: number, amount: number) => void): () => void {
    return this.economyState.onDeposit(listener);
  }

  /** Slot `slot`'s economy; null for a slot that is not playing. */
  public economyOf(slot: number): EconomyView | null {
    return this.realms.of(slot)?.economy ?? null;
  }

  /** Slot `slot`'s workers and worker limit; null for a slot that is not playing. */
  public populationOf(slot: number): PopulationSummary | null {
    return this.realms.populationOf(slot);
  }

  /** Slot `slot`'s technologies; null for a slot that is not playing. */
  public researchOf(slot: number): ResearchView | null {
    return this.realms.of(slot)?.research ?? null;
  }

  /** Every player slot's home area in slot order, as large as its Keep makes it (the same array until one changes); [] for a world without a match. */
  public get homeAreas(): readonly HomeArea[] {
    return this.match.homeAreas;
  }

  /** The home slot's opening: its phase, time left and placed buildings; null for a world without a match. */
  public get opening(): OpeningView | null {
    return this.match.opening;
  }

  /** Slot `slot`'s opening; null for a world without a match or a slot that is not playing. */
  public openingOf(slot: number): OpeningView | null {
    return this.match.openingOf(slot);
  }

  /** The slots taking part in the match, ascending; [0] for a world without a match. */
  public get players(): readonly number[] {
    return this.match.players;
  }

  /** The id the next peasant of any slot will get; for the checksum. */
  public get nextPeasantId(): number { return this.realms.nextPeasantId; }

  /** The ids of the buildings placed free in every slot's opening, merged ascending; for the checksum. */
  public openingFreeIds(): readonly number[] {
    return this.match.freeIds();
  }

  /** The player slot this world's player holds: the slot `apply` and `canPlace` act as by default. */
  public get homeSlot(): number {
    return this.match.homeSlot;
  }

  /** Number of simulation ticks run since the world was generated. */
  public get tickCount(): number {
    return this.ticks;
  }

  /**
   * Advances the world by one simulation tick: what a castle that fell last tick leaves behind is cleared away, the openings' countdowns, every realm's research, then realm by realm in slot order its
   * peasants, then its production, whose batches the workers pick up (the trees woodcutters finished a round on give
   * it up, the last round fells them into stumps), then stumps whose time is up are cleared away, then the army:
   * training, raids and every unit's fighting, then the holds on Gates and Towers (a held one changes owner), then
   * the wild animals; last, a war match settles (so slots going out on one tick settle together).
   */
  public tick(): void {
    this.ticks++;
    for (const slot of this.match.takeFallen()) this.clearFallen(slot);
    this.match.tick();
    this.researches.tick();
    this.realms.tick((felled) => this.felling.chop(felled));
    this.felling.tick();
    const cleared = this.army.clearedWaves;
    this.army.tick();
    const bonus = 5 * (this.army.clearedWaves - cleared);
    if (bonus && !this.army.keepFallen) {
      for (const realm of this.realms.all()) realm.population.happiness.change(bonus);
    }
    this.captures.tick(this.army.units(), (object, owner) => this.lifecycle.transfer(object, owner));
    this.wildlife.tick();
    this.match.settle();
  }

  /** True for a war match: no raids, the teams fight each other until one is left. Render, UI and game read it. */
  public get isWar(): boolean {
    return this.match.isWar;
  }

  /** True when `a` and `b` are the same owner or on one team: they never fight, and pass each other's gates. */
  public allied(a: Owner | undefined, b: Owner | undefined): boolean {
    return this.match.teams.allied(a, b);
  }

  /** The team of `slot`; undefined for the raiders and slots that are not playing. */
  public teamOf(slot: Owner): number | undefined {
    return this.match.teams.of(slot);
  }

  /** How a war match stands; always playing outside one. */
  public get outcome(): OutcomeView {
    return this.match.outcome;
  }

  /** Every hold on a Gate or Tower under way, in ascending building id order: id, holding slot, ticks held. */
  public captureHolds(): Iterable<CaptureHold> {
    return this.captures.entries();
  }

  /** All soldiers and raiders in ascending id order. */
  public units(): Iterable<UnitView> {
    return this.army.units();
  }

  /** Catapult stones still in flight. */
  public get rocks(): readonly FlyingRock[] {
    return this.army.rocks;
  }

  /** The unit `id`, or undefined when there is none. */
  public unitById(id: number): UnitView | undefined {
    return this.army.unitById(id);
  }

  /** Where a move order to (tx, ty) given now would send each of the home slot's soldiers `unitIds`. Changes nothing. */
  public moveSpots(unitIds: readonly number[], tx: number, ty: number): MoveSpot[] {
    return this.army.moveSpots(unitIds, tx, ty, this.homeSlot);
  }

  /** The home slot's living soldiers, and the soldier limit (trained plus queued soldiers may not exceed it). */
  public get soldiers(): SoldierSummary {
    return this.army.soldiersOf(this.homeSlot);
  }

  /** Slot `slot`'s living soldiers, and the soldier limit (trained plus queued soldiers may not exceed it). */
  public soldiersOf(slot: number): SoldierSummary {
    return this.army.soldiersOf(slot);
  }

  /** Current placement maxima for the home player's build menu. */
  public get buildingLimits(): BuildingLimits { return this.realms.of(this.homeSlot)!.limits.buildings; }

  /** How many more buildings of `kind` the home player may place; null when there is no limit. */
  public buildingsLeft(kind: ObjectKind): number | null { return this.realms.of(this.homeSlot)!.buildingsLeft(kind); }

  /** Home recruits across all queues. */
  public get queuedSoldiers(): number { return this.army.queuedOf(this.homeSlot); }

  /** What Barracks `objectId` is training; null when it is not a standing Barracks. */
  public trainingQueue(objectId: number): TrainingQueueView | null {
    return this.army.trainingQueue(objectId);
  }

  /** Every Barracks' queue in ascending id order, as [id, queue]; for the checksum. */
  public trainingQueues(): Iterable<readonly [number, TrainingQueueView]> {
    return this.army.trainingQueues();
  }

  /** The level of the raiders' waves; medium without a match or a chosen level. */
  public get raidLevel(): Level {
    return this.raidLevelOfMatch;
  }

  /** The raid timer, whether the Keep has fallen, and the raiders alive. */
  public get raids(): RaidView {
    return this.army.raidView;
  }

  /** The id the next unit will get; for the checksum. */
  public get nextUnitId(): number {
    return this.army.nextUnitId;
  }

  /**
   * Adds a unit of `kind` for `owner` on tile (tx, ty) without any rule or cost. For setting worlds up (tests,
   * scenarios) only, like `spawn`.
   */
  public spawnUnit(owner: Owner, kind: UnitKind, tx: number, ty: number): UnitView {
    return this.army.spawn(owner, kind, tx, ty);
  }

  /** All wild animals in ascending id order. */
  public animals(): Iterable<AnimalView> {
    return this.wildlife.animals();
  }

  /** The id the next animal will get; for the checksum. */
  public get nextAnimalId(): number {
    return this.wildlife.nextId;
  }

  /** Adds an animal of `kind` on (tx, ty) in group `groupId` (else leading its own). For the generator and tests only. */
  public spawnAnimal(kind: AnimalKind, tx: number, ty: number, groupId?: number): AnimalView {
    return this.wildlife.spawn(kind, tx, ty, groupId);
  }

  /** Ticks before the stump `objectId` is cleared away; 0 when it is not a stump. */
  public stumpTicksLeft(objectId: number): number {
    return this.stumps.ticksLeft(objectId);
  }

  /** The hit points of the standing building `objectId`; null for trees, stumps and unknown ids. */
  public buildingHitPoints(objectId: number): HitPoints | null {
    return this.structures.hitPoints(objectId);
  }

  /** Soldiers' blows on building `objectId` that have not yet taken a whole hit point (see `Structures.chipped`). */
  public buildingChips(objectId: number): number {
    return this.structures.chipped(objectId);
  }

  /** Rounds of wood already taken from the standing tree `objectId`; 0 for an untouched tree or any other id. */
  public treeChopsTaken(objectId: number): number {
    return this.felling.chopsTaken(objectId);
  }

  /** The peasant `id`, or undefined when there is none. */
  public peasantById(id: number): PeasantView | undefined {
    return this.realms.peasantById(id);
  }

  /** All peasants of every slot in ascending id order. */
  public peasants(): Iterable<PeasantView> {
    return this.realms.peasants();
  }

  /** How many of the home slot's workers there are and the worker limit its homes give. */
  public get population(): PopulationSummary {
    return this.populationOf(this.homeSlot) ?? { count: 0, housing: 0 };
  }

  /** What the production building `objectId` and its worker are doing; null for non-producers and unknown ids. */
  public productionState(objectId: number): ProductionState | null {
    const realm = this.realms.ownerOf(this.objectById(objectId));
    return realm ? realm.population.withJobStatus(objectId, realm.production.state(objectId)) : null;
  }

  /** Ticks the production building `objectId` is still skipped by job assignment (its worker could not reach it). */
  public jobSkipTicks(objectId: number): number {
    return this.realms.ownerOf(this.objectById(objectId))?.population.jobSkipTicks(objectId) ?? 0;
  }

  /** How dangerous the production building `objectId` is to its workers; null when none was killed there lately. */
  public jobDanger(objectId: number): JobDangerView | null {
    return this.realms.ownerOf(this.objectById(objectId))?.population.jobDanger(objectId) ?? null;
  }

  /** What the home slot's buildings without a worker at work wait for, by building id. Render, UI and game read it. */
  public get workerWaits(): ReadonlyMap<number, WorkerWait> {
    return this.realms.of(this.homeSlot)?.population.workerWaits() ?? new Map();
  }

  /** Ticks done in the current cycle of production building `objectId`, else null. Allocation-free, for per-frame use. */
  public productionProgress(objectId: number): number | null {
    return this.realms.ownerOf(this.objectById(objectId))?.production.progress(objectId) ?? null;
  }

  /**
   * True when the match is over for the home player: a local session then stops even if computer opponents remain, but
   * goes on while an ally still fights. Online peers still tick together.
   */
  public get finished(): boolean {
    if (!this.isWar) return this.army.keepFallen || this.opening?.phase === 'lost';
    return this.outcome.phase === 'ended' || this.outcome.beaten.includes(this.homeSlot);
  }

  /** Home realm arrival clock for the HUD. */
  public get happiness(): HappinessView {
    return this.realms.of(this.homeSlot)!.population.happiness;
  }

  /** Final totals for the local match report. */
  public get report(): { enemies: number; casualties: number; collected: number; waves: number } {
    const population = this.realms.of(this.homeSlot)!.population;
    const losses = this.army.losses.get(this.homeSlot) ?? 0;
    let enemies = 0;
    for (const [owner, count] of this.army.losses) if (owner !== this.homeSlot) enemies += count;
    return { enemies, casualties: losses + population.happiness.deaths, collected: this.realms.of(this.homeSlot)!.economy.collected,
      waves: this.army.clearedWaves };
  }

  /** Number of objects currently in the world. */
  public get objectCount(): number {
    return this.index.count;
  }

  /** The object with `id`, or undefined when there is none. */
  public objectById(id: number): MapObject | undefined {
    return this.index.objectById(id);
  }

  /** The object covering tile (tx, ty), or undefined when the tile is free or outside the map. */
  public objectAt(tx: number, ty: number): MapObject | undefined {
    return this.index.objectAt(tx, ty);
  }

  /** Whether a walker can stand here on passable terrain, free or under a tree, stump, gate or stairs. */
  public isWalkable(tx: number, ty: number): boolean {
    return this.index.isWalkable(tx, ty);
  }

  /** What tile (tx, ty) is to a walker: blocked, ground, stairs or a wall-walk top (see `canStep`). */
  public walkClass(tx: number, ty: number): WalkClass {
    return this.index.walkClass(tx, ty);
  }

  /** The walkable tiles sharing an edge with object `objectId`, row by row; [] for an unknown id. */
  public accessTiles(objectId: number): TileCoord[] {
    return this.index.accessTiles(objectId);
  }

  /** All objects in ascending id order. Do not add or remove objects while iterating. */
  public objects(): Iterable<MapObject> {
    return this.index.objects();
  }

  /**
   * Whether a building of `kind` may be placed with its footprint starting at (tx, ty); the first failing rule wins
   * (see `checkPlacement`; `BlocksKeepDoor` last), checked as `slot` (the home slot by default). Does not look at resources. An unknown
   * `kind` is reported as NotBuildable.
   */
  public canPlace(kind: ObjectKind, tx: number, ty: number, slot: number = this.homeSlot): PlacementCheck {
    if (!this.isWar && this.army.keepFallen) return { ok: false, reason: 'GameOver' };
    return this.lifecycle.canPlace(kind, tx, ty, slot);
  }

  /**
   * Whether the building `objectId` may be repaired now as `slot` (the home slot by default), and what it costs. Does
   * not look at resources.
   */
  public canRepair(objectId: number, slot: number = this.homeSlot): RepairCheck | CommandFailure {
    return this.repairs.check(objectId, slot);
  }

  /**
   * What a `placeWallLine` command for walls of `kind` from `from` to `to` would build, raise and repair now: its tiles, which get work, and the cost.
   * Changes nothing; the command does exactly this work. Checked as `slot` (the home slot by default). Call
   * per frame for the drag ghost.
   */
  public previewWallLine(kind: WallKind, from: TileCoord, to: TileCoord, slot: number = this.homeSlot): WallLinePreview {
    return this.walls.preview(kind, from, to, slot);
  }

  /**
   * Executes a command of player `slot` (the home slot by default). A slot that is not a playing player slot gets
   * `UnknownCommand`. On failure, including a malformed command, nothing changes and no listener is called.
   */
  public apply(command: ObjectCommand, slot?: number): ObjectCommandResult;
  public apply(command: WorldCommand, slot?: number): CommandResult;
  public apply(command: WorldCommand, slot: number = this.homeSlot): CommandResult {
    if (!this.isWar && this.army.keepFallen) return { ok: false, reason: 'GameOver' };
    const result = this.run(command, slot);
    this.match.settle();
    return result;
  }

  /**
   * Executes an admin mode command as player `slot` (the home slot by default), past costs and rules. For the dev aids
   * in a local game only: it never travels in a turn, so in an online match it would put the worlds out of step.
   */
  public applyAdmin(command: AdminCommand, slot: number = this.homeSlot): AdminResult {
    return this.finished ? { ok: false, reason: 'GameOver' } : this.admin.apply(command, slot);
  }

  /** `slot`'s castle fell and the others play on: its soldiers scatter, and its buildings collapse with their workers. */
  private clearFallen(slot: number): void {
    this.army.disband(slot);
    this.lifecycle.raze(slot);
  }

  /** `apply` before the match settles. */
  private run(command: WorldCommand, slot: number): CommandResult {
    if (!isWorldCommand(command)) return { ok: false, reason: 'UnknownCommand' };
    if (!isPlayerSlot(slot) || !this.match.isPlaying(slot)) return { ok: false, reason: 'UnknownCommand' };
    const refused = this.match.commandFailure(command.type, slot);
    if (refused) return refused;
    switch (command.type) {
      case 'placeBuilding':
        return this.lifecycle.placeBuilding(command.kind, command.tx, command.ty, command.facing, slot);
      case 'upgradeKeep': return this.lifecycle.upgradeKeep(command.objectId, slot);
      case 'research': return this.researches.start(command.technology, slot);
      case 'queueResearch': return this.researches.enqueue(command.technology, slot);
      case 'unqueueResearch': return this.researches.cancel(command.technology, slot);
      case 'demolish': return this.lifecycle.demolish(command.objectId, slot);
      case 'repair': return this.repairs.repair(command.objectId, slot);
      case 'placeWallLine': return this.walls.build(command, slot);
      case 'cancelTraining':
      case 'trainUnit': return this.army.train(command, slot);
      case 'orderMove':
      case 'orderAttack':
        return this.army.order(command, slot);
      case 'setStance': return this.army.setStance(command, slot);
      case 'resign': return this.match.resign(slot);
      default: return { ok: false, reason: 'UnknownCommand' };
    }
  }

  /**
   * Adds an object without the building rules (buildable, terrain, slope, cost). For the map generator only;
   * throws a RangeError when the kind is unknown or the footprint is outside the map or occupied.
   */
  public spawn(kind: ObjectKind, tx: number, ty: number): MapObject {
    return this.lifecycle.spawn(kind, tx, ty);
  }

  /** Calls `listener` for every object added or removed, and every tree chopped, from now on. Returns a function that unsubscribes it. */
  public onChange(listener: (change: WorldChange) => void): () => void {
    return this.listeners.add(listener);
  }
}
