// The castle advisor: when Hard plans its wall ring, and which piece of it to build next, one step per think.
import type { EconomyView } from '../sim/economy';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import { ResourceKind } from '../sim/resource-kind';
import type { TileCoord } from '../sim/tile-coord';
import { wallLineTiles } from '../sim/wall-line';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import type { RealmSnapshot } from './realm-snapshot';
import { WallRing } from './wall-ring';

/** Plans a ring round the Keep, builds it piece by piece once the army stands, and rebuilds lost pieces. */
export class CastleAdvisor {
  /** The ring being built or kept, or null before planning, after a drop and once given up. */
  private ring: WallRing | null = null;
  /** Rings planned so far (found or not); none is planned past `AI_CONFIG.wallAttempts`. */
  private attempts = 0;
  /** The tick of the last drop, or null when none was dropped. */
  private droppedAt: number | null = null;
  /** Thinks in a row whose step failed a rule other than cost. */
  private failures = 0;
  /** True once building began (opening over, a Barracks, `attackMinSoldiers` soldiers); it then never waits again. */
  private started = false;

  /**
   * Plans a new ring with `WallRing.around` when the profile builds walls, the opening phase is over, no ring is
   * planned, fewer than `AI_CONFIG.wallAttempts` were tried, and `AI_CONFIG.dropRetryTicks` passed since the last
   * drop. A ring not found counts as a drop. Call at the start of every think, before the site finder searches, so
   * `reserved()` keeps buildings off the ring from its first think.
   */
  public plan(world: World, snapshot: RealmSnapshot, profile: LevelProfile): void {
    if (!profile.walls || this.ring !== null || this.attempts >= AI_CONFIG.wallAttempts) return;
    if (snapshot.keep === null || world.openingOf(snapshot.slot)?.phase === 'opening') return;
    if (this.droppedAt !== null && snapshot.tick - this.droppedAt < AI_CONFIG.dropRetryTicks) return;
    this.attempts++;
    this.ring = WallRing.around(world, snapshot);
    if (this.ring === null) this.droppedAt = snapshot.tick;
  }

  /** The planned ring, whose tiles the site finder keeps clear; null when none is planned. */
  public reserved(): WallRing | null {
    return this.ring;
  }

  /**
   * At most one command: the next missing piece of the ring, in order the first Tower, the second, the Gate (each
   * when `economy` can pay for it), then each side as a corner-to-corner `placeWallLine` until every tile of it holds
   * an own castle piece. Nothing until building has begun (the opening over, a Barracks, `profile.attackMinSoldiers`
   * soldiers). A step that fails a rule other than cost is a failed try; after `AI_CONFIG.giveUpTries` of them the
   * ring is dropped at `tick`. Call once per think, after `plan`.
   */
  public commands(
    world: World,
    snapshot: RealmSnapshot,
    economy: EconomyView,
    profile: LevelProfile,
    tick: number,
  ): WorldCommand[] {
    const ring = this.ring;
    if (ring === null || !this.ready(world, snapshot, profile)) return [];
    const slot = snapshot.slot;
    for (const tower of ring.towers) {
      if (!this.towerAt(world, slot, tower)) return this.piece(world, economy, ObjectKind.Tower, tower, slot, tick);
    }
    const gate = world.objectAt(ring.gate.tx, ring.gate.ty);
    if (gate?.kind !== ObjectKind.Gate || gate.owner !== slot) {
      return this.piece(world, economy, ObjectKind.Gate, ring.gate, slot, tick);
    }
    for (const { from, to } of ring.sides()) {
      if (wallLineTiles(from, to).every((t) => WallRing.ownPiece(world, slot, t.tx, t.ty))) continue;
      if (world.previewWallLine(from, to, slot).placedCount > 0) {
        return this.done({ type: 'placeWallLine', fromTx: from.tx, fromTy: from.ty, toTx: to.tx, toTy: to.ty });
      }
      // Nothing placeable now: only the stone is short while some tile is valid, else the line breaks a rule.
      return this.anyValid(world, from, to, slot) ? [] : this.failed(tick);
    }
    this.failures = 0;
    return [];
  }

  /** True once building may begin; latches, so a later smaller army does not stop it. */
  private ready(world: World, snapshot: RealmSnapshot, profile: LevelProfile): boolean {
    if (this.started) return true;
    const opening = world.openingOf(snapshot.slot)?.phase === 'opening';
    const barracks = (snapshot.counts.get(ObjectKind.Barracks) ?? 0) > 0;
    this.started = !opening && barracks && snapshot.soldiers.length >= profile.attackMinSoldiers;
    return this.started;
  }

  /** True when some tile of the line from `from` to `to` may take a Wall for `slot` now (cost aside). */
  private anyValid(world: World, from: TileCoord, to: TileCoord, slot: number): boolean {
    return wallLineTiles(from, to).some((t) => world.canPlace(ObjectKind.Wall, t.tx, t.ty, slot).ok);
  }

  /** True when an own Tower stands with its footprint at `corner`. */
  private towerAt(world: World, slot: number, corner: TileCoord): boolean {
    const object = world.objectAt(corner.tx, corner.ty);
    if (object?.kind !== ObjectKind.Tower || object.owner !== slot) return false;
    return object.tx === corner.tx && object.ty === corner.ty;
  }

  /** The command placing a Tower or the Gate at `at`; none while stone is short; a failed try if it may not stand. */
  private piece(
    world: World,
    economy: EconomyView,
    kind: ObjectKind,
    at: TileCoord,
    slot: number,
    tick: number,
  ): WorldCommand[] {
    if (!world.canPlace(kind, at.tx, at.ty, slot).ok) return this.failed(tick);
    if (economy.amount(ResourceKind.Stone) < OBJECT_KINDS[kind].cost[ResourceKind.Stone]) return [];
    if (kind !== ObjectKind.Gate) return this.done({ type: 'placeBuilding', kind, tx: at.tx, ty: at.ty });
    return this.done({ type: 'placeBuilding', kind, tx: at.tx, ty: at.ty, facing: this.ring!.gateFacing });
  }

  /** `command` as this think's step, which clears the failed tries. */
  private done(command: WorldCommand): WorldCommand[] {
    this.failures = 0;
    return [command];
  }

  /** Counts a failed try; at `AI_CONFIG.giveUpTries` drops the ring at `tick`. */
  private failed(tick: number): WorldCommand[] {
    this.failures++;
    if (this.failures >= AI_CONFIG.giveUpTries) {
      this.ring = null;
      this.droppedAt = tick;
      this.failures = 0;
    }
    return [];
  }
}
