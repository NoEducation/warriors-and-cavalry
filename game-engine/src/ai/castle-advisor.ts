// The castle advisor: when the computer plans its wall ring, and which piece of it to build next, one step per think.
import type { EconomyView } from '../sim/economy';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import { ResourceKind } from '../sim/resource-kind';
import type { TileCoord } from '../sim/tile-coord';
import { wallLineTiles } from '../sim/wall-line';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import type { BuildRequest } from './builder';
import { CastlePlan } from './castle-ground';
import { ownPiece, ownTowerAt, placeableInPeace } from './castle-pieces';
import { planTown } from './plan-town';
import type { RealmSnapshot } from './realm-snapshot';
import { TreeClearing } from './tree-clearing';
import { WallRing } from './wall-ring';
import { wallAfterClearing } from './wall-trees';
import { knownWall, wallUpgrade } from './wall-upgrade';
import { wardWork } from './ward-builder';
import { WardPlanner } from './ward-planner';

/** A `placeBuilding` command. */
type PlaceBuilding = Extract<WorldCommand, { type: 'placeBuilding' }>;

/** Plans a ring round the Keep and an outer ward round that, builds it piece by piece once the army stands, and rebuilds lost pieces. */
export class CastleAdvisor {
  /** The castle being built or kept, or null before planning, after a drop and once given up. */
  private castle: CastlePlan | null = null;
  /** Rings planned so far (found or not); none is planned past `AI_CONFIG.wallAttempts`. */
  private attempts = 0;
  /** The tick of the last drop, or null when none was dropped. */
  private droppedAt: number | null = null;
  /** Thinks in a row whose step failed a rule other than cost (a step placed or waiting for stone ends the run). */
  private failures = 0;
  /** True once building began (opening over, a Barracks, `attackMinSoldiers` soldiers); it then never waits again. */
  private started = false;
  /** Asks for huts to fell the trees left on the ring. */
  private readonly clearing = new TreeClearing();
  /** The same for the outer ward. */
  private readonly wardClearing = new TreeClearing();

  /**
   * Plans a new ring with `WallRing.around`, and with `profile.outerWard` a ward round it (`WardPlanner`), then a plot for every building of `profile.town` (`planTown`), when the
   * profile builds walls, the opening phase is over, no ring is planned, fewer than `AI_CONFIG.wallAttempts` were tried, and `AI_CONFIG.dropRetryTicks` passed since the last
   * drop. A ring not found counts as a drop. Call at the start of every think, before the site finder searches, so
   * `reserved()` keeps buildings off the ring from its first think.
   */
  public plan(world: World, snapshot: RealmSnapshot, profile: LevelProfile): void {
    if (!profile.walls || this.castle !== null || this.attempts >= AI_CONFIG.wallAttempts) return;
    if (snapshot.keep === null || world.openingOf(snapshot.slot)?.phase === 'opening') return;
    if (this.droppedAt !== null && snapshot.tick - this.droppedAt < AI_CONFIG.dropRetryTicks) return;
    this.attempts++;
    this.castle = this.planned(world, snapshot, profile);
    if (this.castle === null) this.droppedAt = snapshot.tick;
  }

  /** The castle of `profile` with its whole town; null when no ring fits. */
  private planned(world: World, snapshot: RealmSnapshot, profile: LevelProfile): CastlePlan | null {
    const inner = profile.outerWard ? WallRing.around(world, snapshot) : null;
    const ward = inner === null ? null : new WardPlanner(world, snapshot, inner).plan();
    // Without an outer ward the town needs its room inside the ring itself.
    const ring = ward === null ? WallRing.around(world, snapshot, AI_CONFIG.townMargins) : inner;
    if (ring === null) return null;
    // Round a ring of its own, huts find room outside; between two walls the town must keep it.
    const trees = ward === null ? [] : ring.tiles().filter(({ tx, ty }) => world.objectAt(tx, ty)?.kind === ObjectKind.Tree);
    return new CastlePlan(ring, ward, planTown(world, snapshot, ring, ward, profile.town, trees));
  }

  /** The planned castle, whose tiles the site finder keeps clear; null when none is planned. */
  public reserved(): CastlePlan | null {
    return this.castle;
  }

  /** The footprint corners of the Towers archers are wanted on first: the outer ward's, those by its front Gate leading. */
  public watchTowers(): readonly TileCoord[] {
    return this.castle?.ward?.towers ?? [];
  }

  /**
   * At most one command: the next missing piece of the ring, in order the first Tower, the second, the Gate (each
   * when `economy` can pay for it), then each side as a corner-to-corner `placeWallLine` until every tile of it holds
   * an own castle piece, of the best wall it knows, then stairs, the outer ward (`wardWork`) and last the steps of `wallUpgrade`; a side whose only missing tiles hold a tree or stump is passed over until those clear.
   * Nothing until building has begun (the opening over, a Barracks, `profile.attackMinSoldiers` soldiers). A step
   * that fails a rule other than cost or an enemy nearby is a failed try; after `AI_CONFIG.giveUpTries` of them the ring is dropped at
   * `tick`. Call once per think, after `plan`.
   */
  public commands(
    world: World,
    snapshot: RealmSnapshot,
    economy: EconomyView,
    profile: LevelProfile,
    tick: number,
  ): WorldCommand[] {
    if (this.castle === null || !this.ready(world, snapshot, profile)) return [];
    const { ring, ward, town } = this.castle;
    const slot = snapshot.slot;
    for (const { tx, ty } of ring.towers) {
      if (ownTowerAt(world, slot, tx, ty)) continue;
      return this.piece(world, economy, { type: 'placeBuilding', kind: ObjectKind.Tower, tx, ty }, slot, tick);
    }
    const { tx, ty } = ring.gate;
    const gate = world.objectAt(tx, ty);
    if (gate?.kind !== ObjectKind.Gate || gate.owner !== slot) {
      const command = { type: 'placeBuilding', kind: ObjectKind.Gate, tx, ty, facing: ring.gateFacing } as const;
      return this.piece(world, economy, command, slot, tick);
    }
    const wall = knownWall(world, slot);
    for (const { from, to } of ring.sides()) {
      const missing = wallLineTiles(from, to).filter((t) => !ownPiece(world, slot, t.tx, t.ty));
      // Done, or only trees and stumps are left on it: a later think walls those once a woodcutter clears them.
      if (missing.every((t) => wallAfterClearing(world, slot, t.tx, t.ty))) continue;
      const { placedCount, repairedCount } = world.previewWallLine(wall, from, to, slot);
      if (placedCount + repairedCount > 0) {
        return this.done({ type: 'placeWallLine', kind: wall, fromTx: from.tx, fromTy: from.ty, toTx: to.tx, toTy: to.ty });
      }
      // Nothing placeable now: only the stone is short or an enemy is near while some tile is valid, else the line breaks a rule.
      return this.anyValid(world, from, to, slot) ? this.waiting() : this.failed(tick);
    }
    this.failures = 0;
    if (profile.stairs && !snapshot.counts.has(ObjectKind.Stairs) && economy.canAfford(OBJECT_KINDS[ObjectKind.Stairs].cost)) {
      const kind = ObjectKind.Stairs;
      for (const { tx, ty } of ring.insideEdge()) {
        if (!town.covers(tx, ty) && world.canPlace(kind, tx, ty, slot).ok) return [{ type: 'placeBuilding', kind, tx, ty }];
      }
    }
    const work = ward === null ? 'done' : wardWork(world, slot, economy, ward);
    if (work !== 'done') return work === 'waiting' ? [] : [work];
    if (profile.castleStudies.length === 0) return [];
    const lines = [...ring.sides().map(({ from, to }) => wallLineTiles(from, to)), ...(ward?.runs ?? []).map((run) => run.tiles)];
    const better = wallUpgrade(world, snapshot, economy, lines, profile.castleStudies);
    return better === null ? [] : [better];
  }

  /**
   * A Woodcutter hut wanted by a tree left on the castle's walls once building has begun (see `TreeClearing.request`), or
   * null. Call once per think, after `plan`, and pass it to the builder.
   */
  public clearingRequest(world: World, snapshot: RealmSnapshot): BuildRequest | null {
    if (this.castle === null || !this.started) return null;
    const { ring, ward } = this.castle;
    const request = this.clearing.request(world, snapshot, ring);
    if (request !== null || ward === null || !ring.tiles().every((t) => ownPiece(world, snapshot.slot, t.tx, t.ty))) return request;
    return this.wardClearing.request(world, snapshot, ward);
  }

  /** True once building may begin; latches, so a later smaller army does not stop it. */
  private ready(world: World, snapshot: RealmSnapshot, profile: LevelProfile): boolean {
    if (this.started) return true;
    const opening = world.openingOf(snapshot.slot)?.phase === 'opening';
    // Without a quarry the starting stone must pay for the barracks before walls can consume it.
    const minimum = snapshot.counts.has(ObjectKind.Quarry) ? 1 : profile.barracks;
    const barracks = (snapshot.counts.get(ObjectKind.Barracks) ?? 0) >= minimum;
    this.started = !opening && barracks && snapshot.soldiers.length >= profile.attackMinSoldiers;
    return this.started;
  }

  /** True when some tile of the line from `from` to `to` may take a wall for `slot` (cost and enemies nearby aside). */
  private anyValid(world: World, from: TileCoord, to: TileCoord, slot: number): boolean {
    return wallLineTiles(from, to).some((t) => placeableInPeace(world, ObjectKind.LowWall, t.tx, t.ty, slot));
  }

  /** `command` (a Tower or the Gate) as this think's step; none while stone is short or an enemy is near; a failed try if it may not be. */
  private piece(
    world: World,
    economy: EconomyView,
    command: PlaceBuilding,
    slot: number,
    tick: number,
  ): WorldCommand[] {
    const check = world.canPlace(command.kind, command.tx, command.ty, slot);
    if (!check.ok) return check.reason === 'EnemyNearby' ? this.waiting() : this.failed(tick);
    const stone = OBJECT_KINDS[command.kind].cost[ResourceKind.Stone];
    return economy.amount(ResourceKind.Stone) < stone ? this.waiting() : this.done(command);
  }

  /** `command` as this think's step, which clears the failed tries. */
  private done(command: WorldCommand): WorldCommand[] {
    this.failures = 0;
    return [command];
  }

  /** No step this think: it only waits for stone or for an enemy to leave, which ends a run of failed tries. */
  private waiting(): WorldCommand[] {
    this.failures = 0;
    return [];
  }

  /** Counts a failed try; at `AI_CONFIG.giveUpTries` drops the ring at `tick`. */
  private failed(tick: number): WorldCommand[] {
    this.failures++;
    if (this.failures >= AI_CONFIG.giveUpTries) {
      this.castle = null;
      this.droppedAt = tick;
      this.failures = 0;
    }
    return [];
  }
}
