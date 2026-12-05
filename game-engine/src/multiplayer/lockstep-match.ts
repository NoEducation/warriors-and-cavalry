// One online match as the frame loop runs it: the turns received, the lockstep inbox, and the ticks run under the
// gate, with checksum reports. Plain TypeScript: it runs every tick. The network side (Phase 3) feeds it turns.
import { worldChecksum } from '../sim/world-checksum';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { LockstepInbox } from './lockstep-inbox';
import { lockstepTicks } from './lockstep-pace';
import type { LockstepSettings } from './lockstep-settings';
import type { MatchRecorder } from './match-recorder';
import { type Turn, TurnBuffer, type TurnReceipt } from './turn-buffer';

/** A checksum of the world after tick `tick` (`world.tickCount` then), to compare with the other players'. */
export interface ChecksumReport {
  readonly tick: number;
  readonly checksum: number;
}

/** Where a match sends what leaves it: the home player's commands and the checksum reports. */
export interface LockstepOutbox {
  readonly sendCommand: (command: WorldCommand) => void;
  readonly reportChecksum: (report: ChecksumReport) => void;
}

/** How hard a client catches up after falling behind the gate. */
export interface CatchUpLimits {
  /** Turns beyond the normal buffer tolerated before catching up. */
  readonly slackTurns: number;
  /** Most extra ticks run in one frame to catch up. */
  readonly catchUpTicks: number;
}

export class LockstepMatch {
  private readonly turns: TurnBuffer;
  private isStopped = false;
  private heldNow = false;
  private lastReport: ChecksumReport | null = null;
  private held = 0;
  private behind = 0;
  /** The match's inbox: give it to the game in place of the local one. */
  public readonly inbox: LockstepInbox;

  /**
   * A match paced by `settings`, sending what leaves it to `outbox`, and telling `recorder` (when given) every turn it
   * takes and checksum it reports; no turn received yet.
   */
  public constructor(
    private readonly settings: LockstepSettings,
    private readonly outbox: LockstepOutbox,
    private readonly recorder: MatchRecorder | null = null,
  ) {
    this.turns = new TurnBuffer(settings);
    this.inbox = new LockstepInbox(this.turns, outbox.sendCommand);
  }

  /** The tick the simulation may not reach yet: see `TurnBuffer.gateTick`. */
  public get gateTick(): number {
    return this.turns.gateTick;
  }

  /** The number of the last turn received; -1 before turn 0. */
  public get lastTurn(): number {
    return this.turns.lastTurn;
  }

  /** True once `stop` was called: no tick runs any more. */
  public get stopped(): boolean {
    return this.isStopped;
  }

  /** True when the last `run` wanted more ticks than the gate allowed: the game is waiting for turns. */
  public get heldAtGate(): boolean {
    return this.heldNow;
  }

  /** Every tick the gate held back so far: what real time asked for and the turns did not allow yet. */
  public get heldTicks(): number {
    return this.held;
  }

  /** The farthest the simulation was behind the gate at the start of a `run`, in ticks. */
  public get maxBehind(): number {
    return this.behind;
  }

  /** The last checksum reported; null before the first. */
  public get lastChecksum(): ChecksumReport | null {
    return this.lastReport;
  }

  /** Stops the match for good: `run` runs nothing from now on. Call when the match ends (a desync, a player gone). */
  public stop(): void {
    this.isStopped = true;
  }

  /** Takes the next turn from the server; a turn out of order is refused (a protocol error for the caller). */
  public receive(turn: Turn): TurnReceipt {
    const receipt = this.turns.receive(turn);
    if (receipt.ok) this.recorder?.turn(turn);
    return receipt;
  }

  /**
   * Runs `world` to the gate, every tick whose turns are in, applying the commands due but reporting no checksums (the
   * match is over on the server), then stops the match. Call when the match ends with turns still unplayed, to see
   * whether they decided it. Returns the ticks run; none once stopped.
   */
  public finish(world: World): number {
    if (this.isStopped) return 0;
    let ticks = 0;
    for (; world.tickCount < this.turns.gateTick; ticks++) {
      this.inbox.applyDue(world);
      world.tick();
    }
    this.stop();
    return ticks;
  }

  /**
   * Runs up to `wanted` ticks of `world` (what real time asks for), never past the gate, plus a bounded catch-up
   * when far behind it (see `lockstepTicks`). Before each tick applies the commands due; after each tick that ends a
   * checksum period reports the checksum. Returns the ticks run; none once stopped. Call once per frame or background
   * step.
   */
  public run(world: World, wanted: number, limits: CatchUpLimits): number {
    if (this.isStopped) return 0;
    const { ticksPerTurn, inputDelayTurns, checksumEveryTurns } = this.settings;
    const ticks = lockstepTicks({
      wanted,
      toGate: this.turns.gateTick - world.tickCount,
      steadyBehind: (inputDelayTurns + 1) * ticksPerTurn,
      slackTicks: limits.slackTurns * ticksPerTurn,
      catchUpTicks: limits.catchUpTicks,
    });
    this.heldNow = ticks < wanted;
    this.held += Math.max(0, wanted - ticks);
    this.behind = Math.max(this.behind, this.turns.gateTick - world.tickCount);
    const period = checksumEveryTurns * ticksPerTurn;
    for (let i = 0; i < ticks; i++) {
      this.inbox.applyDue(world);
      world.tick();
      if (world.tickCount % period === 0) {
        this.lastReport = { tick: world.tickCount, checksum: worldChecksum(world) };
        this.outbox.reportChecksum(this.lastReport);
        this.recorder?.checksum(this.lastReport);
      }
    }
    return ticks;
  }
}
