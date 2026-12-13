// Notices the sound moments of a world, frame by frame, by comparing it with what it saw last: strikes, deaths,
// tools coming down, trees falling, buildings rising and falling, raid waves, the end of the match. Reads only.
import { TICKS_PER_SECOND } from '../sim/game-time';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { UnitKind } from '../sim/unit-kind';
import type { UnitTarget } from '../sim/unit-view';
import type { World } from '../sim/world';
import type { WorldChange } from '../sim/world-command';
import { AUDIO_CONFIG } from './audio-config';
import { SoundCue } from './sound-cue';
import type { GroundSpot, SoundEvent } from './sound-event';
import { WorkerSounds } from './worker-sounds';

/** Kinds that sound like stone and timber walls when they go up. */
const WALL_KINDS: ReadonlySet<ObjectKind> = new Set<ObjectKind>([ObjectKind.Wall, ObjectKind.Gate, ObjectKind.Tower, ObjectKind.Stairs]);

export class SoundCues {
  private world: World | null = null;
  private unsubscribe: (() => void) | null = null;
  private readonly changes: WorldChange[] = [];
  private lastTick = 0;
  private wave = 0;
  private ended = false;
  private homeStrikeTick = -1;
  /** Each unit's last strike tick, as last seen. */
  private readonly strikes = new Map<number, number>();
  /** Where each living unit and peasant stood when last seen, by id (units and peasants have separate ids). */
  private units = new Map<number, GroundSpot>();
  private peasants = new Map<number, GroundSpot>();
  private readonly workers = new WorkerSounds();

  /** The tick of the home side's last soldier strike as seen here; -1 before any. Drives the battle music. */
  public get lastHomeStrikeTick(): number {
    return this.homeStrikeTick;
  }

  /**
   * The sound moments of `world` since the last call. Call once per frame, after ticking. The first call, a call with
   * another world, or one after more than `AUDIO_CONFIG.staleTicks` ticks (a hidden tab caught up) only takes note.
   */
  public update(world: World): readonly SoundEvent[] {
    const fresh = world !== this.world;
    if (fresh) this.follow(world);
    const stale = world.tickCount - this.lastTick > AUDIO_CONFIG.staleTicks;
    const events: SoundEvent[] = [];
    if (!fresh && !stale) this.notice(world, events);
    this.remember(world);
    return events;
  }

  /** Stops listening to the current world. Call when sound is torn down. */
  public dispose(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.world = null;
    this.changes.length = 0;
  }

  private follow(world: World): void {
    this.dispose();
    this.world = world;
    this.unsubscribe = world.onChange((change) => this.changes.push(change));
    this.strikes.clear();
    this.homeStrikeTick = -1;
  }

  private notice(world: World, out: SoundEvent[]): void {
    for (const unit of world.units()) {
      if (unit.lastStrikeTick < 0 || this.strikes.get(unit.id) === unit.lastStrikeTick) continue;
      if (unit.owner === world.homeSlot) this.homeStrikeTick = unit.lastStrikeTick;
      const target = this.spotOf(world, unit.target) ?? { x: unit.tx + 0.5, z: unit.ty + 0.5 };
      if (unit.kind === UnitKind.Archer && !unit.lastStrikeWithKnife) {
        out.push({ cue: SoundCue.BowLoose, at: { x: unit.tx + 0.5, z: unit.ty + 0.5 }, delaySeconds: 0 });
        out.push({ cue: SoundCue.ArrowHit, at: target, delaySeconds: AUDIO_CONFIG.arrowFlightSeconds });
      } else {
        out.push({ cue: SoundCue.SpearHit, at: target, delaySeconds: 0 });
      }
    }
    for (const [id, at] of this.units) if (!world.unitById(id)) out.push({ cue: SoundCue.Death, at, delaySeconds: 0 });
    for (const [id, at] of this.peasants) if (!world.peasantById(id)) out.push({ cue: SoundCue.Death, at, delaySeconds: 0 });
    this.workers.collect(world, this.lastTick / TICKS_PER_SECOND, world.tickCount / TICKS_PER_SECOND, out);
    for (const change of this.changes) this.noticeChange(change, out);
    if (world.raids.wave > this.wave) out.push({ cue: SoundCue.RaidHorn, at: null, delaySeconds: 0 });
    if (!this.ended && world.outcome.phase === 'ended') {
      const won = world.outcome.winner === world.homeSlot;
      out.push({ cue: won ? SoundCue.Victory : SoundCue.Defeat, at: null, delaySeconds: 0 });
    }
  }

  private noticeChange(change: WorldChange, out: SoundEvent[]): void {
    const { object } = change;
    const at = centreOf(object.kind, object.tx, object.ty);
    if (change.type === 'removed' && object.kind === ObjectKind.Tree) out.push({ cue: SoundCue.TreeFall, at, delaySeconds: 0 });
    if (object.owner === undefined || object.kind === ObjectKind.Stump) return;
    if (change.type === 'added') {
      out.push({ cue: WALL_KINDS.has(object.kind) ? SoundCue.WallPlaced : SoundCue.BuildingPlaced, at, delaySeconds: 0 });
    } else if (change.type === 'removed') {
      out.push({ cue: SoundCue.BuildingDestroyed, at, delaySeconds: 0 });
    }
  }

  /** Takes note of `world` as it is now, for the next update to compare with. */
  private remember(world: World): void {
    this.changes.length = 0;
    this.lastTick = world.tickCount;
    this.wave = world.raids.wave;
    this.ended = world.outcome.phase === 'ended';
    const units = new Map<number, GroundSpot>();
    for (const unit of world.units()) {
      this.strikes.set(unit.id, unit.lastStrikeTick);
      units.set(unit.id, { x: unit.tx + 0.5, z: unit.ty + 0.5 });
    }
    for (const id of this.strikes.keys()) if (!units.has(id)) this.strikes.delete(id);
    const peasants = new Map<number, GroundSpot>();
    for (const peasant of world.peasants()) peasants.set(peasant.id, { x: peasant.tx + 0.5, z: peasant.ty + 0.5 });
    this.units = units;
    this.peasants = peasants;
  }

  /** Where `target` is now; null when there is none or it is gone. */
  private spotOf(world: World, target: UnitTarget | null): GroundSpot | null {
    if (!target) return null;
    const walker = target.type === 'unit' ? world.unitById(target.id) : target.type === 'peasant' ? world.peasantById(target.id) : undefined;
    if (walker) return { x: walker.tx + 0.5, z: walker.ty + 0.5 };
    const object = target.type === 'building' ? world.objectById(target.id) : undefined;
    return object ? centreOf(object.kind, object.tx, object.ty) : null;
  }
}

/** The middle of a `kind` footprint whose lowest corner is (tx, ty). */
function centreOf(kind: ObjectKind, tx: number, ty: number): GroundSpot {
  const info = OBJECT_KINDS[kind];
  return { x: tx + info.width / 2, z: ty + info.height / 2 };
}
