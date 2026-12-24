// The fallen: where each unit was last drawn, and, once it is gone from the world (it died), its body lying there,
// sinking slowly out of sight. Drawing only: the simulation removes the dead at once.
import * as THREE from 'three';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { type ArmySkills, NO_SKILLS } from '../sim/army-skills';
import type { Owner } from '../sim/owner';
import type { UnitKind } from '../sim/unit-kind';

/** How long the dead lie; frozen, tune by editing the source. */
export const CORPSE_CONFIG = Object.freeze({
  /** Ticks a body lies before it starts to sink. */
  lieTicks: 30 * TICKS_PER_SECOND,
  /** Ticks it takes to sink out of sight. */
  sinkTicks: 12 * TICKS_PER_SECOND,
  /** How deep it sinks, in world units: enough to hide a body lying flat. */
  sinkDepth: 0.3,
  /** Height of a lying body's middle above the ground. */
  lift: 0.07,
});

/** A unit as last drawn, or a body lying where it fell. */
export interface Fallen {
  readonly kind: UnitKind;
  readonly owner: Owner;
  /** How far research had improved it when last seen; a change of gear shows on the body too. */
  level: number;
  /** What its army had learned when last seen. */
  skills: ArmySkills;
  /** Feet position when last drawn standing. */
  readonly position: THREE.Vector3;
  heading: number;
  /** The frame it was last seen alive in; the tick it died at, once dead. */
  seenFrame: number;
  deathTick: number;
}

export class UnitCorpses {
  private readonly living = new Map<number, Fallen>();
  private readonly dead: Fallen[] = [];
  private frame = 0;

  /** Starts a frame: units not `see`n before `end` count as fallen. Call before seeing the frame's units. */
  public begin(): void {
    this.frame++;
  }

  /**
   * Records that unit `id` is alive this frame; with `position` (null while it is out of sight), where it stands
   * and faces. Allocates only for a unit seen for the first time.
   */
  public see(id: number, kind: UnitKind, owner: Owner, position: THREE.Vector3 | null, heading: number, level = 0, skills = NO_SKILLS): void {
    let entry = this.living.get(id);
    if (!entry) {
      if (!position) return;
      entry = { kind, owner, level, skills, position: position.clone(), heading, seenFrame: this.frame, deathTick: -1 };
      this.living.set(id, entry);
    }
    entry.seenFrame = this.frame;
    entry.level = level;
    entry.skills = skills;
    if (position) {
      entry.position.copy(position);
      entry.heading = heading;
    }
  }

  /** Ends the frame at world tick `tick`: units not seen fall where they were, and bodies sunk out of sight go. */
  public end(tick: number): void {
    for (const [id, entry] of this.living) {
      if (entry.seenFrame === this.frame) continue;
      this.living.delete(id);
      entry.deathTick = tick;
      this.dead.push(entry);
    }
    const gone = CORPSE_CONFIG.lieTicks + CORPSE_CONFIG.sinkTicks;
    let kept = 0;
    for (const body of this.dead) if (tick - body.deathTick < gone) this.dead[kept++] = body;
    this.dead.length = kept;
  }

  /** The bodies lying now, oldest first. */
  public bodies(): readonly Fallen[] {
    return this.dead;
  }

  /** How far `body` has sunk at world time `time` (in ticks): 0 while it lies, up to `sinkDepth`. */
  public sunk(body: Fallen, time: number): number {
    const t = (time - body.deathTick - CORPSE_CONFIG.lieTicks) / CORPSE_CONFIG.sinkTicks;
    return Math.min(Math.max(t, 0), 1) * CORPSE_CONFIG.sinkDepth;
  }

  /** Forgets every unit and body. */
  public clear(): void {
    this.living.clear();
    this.dead.length = 0;
  }
}
