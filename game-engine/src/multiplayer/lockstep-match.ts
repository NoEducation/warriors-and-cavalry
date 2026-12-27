// One online match as the frame loop runs it: the turns received, the lockstep inbox, and the ticks run under the
// gate, with checksum reports. Plain TypeScript: it runs every tick. The network side (Phase 3) feeds it turns.
import { worldChecksum } from '../sim/world-checksum';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { LockstepInbox } from './lockstep-inbox';
import { type LockstepClock, type LockstepPacing, STILL_CLOCK, lockstepCatchUp, lockstepRate, lockstepTicks } from './lockstep-pace';
import type { LockstepSettings } from './lockstep-settings';
import type { MatchRecorder } from './match-recorder';
import { SpareWindow } from './spare-window';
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

/** The computer players of a match: `beforeTick` lets them look at the world and hand over their commands. */
export interface MatchComputers {
  beforeTick(world: World, sink: { submit(world: World, slot: number, command: WorldCommand): void }): void;
}

export class LockstepMatch {
  private readonly turns: TurnBuffer;
  private isStopped = false;
  private heldNow = false;
  private lastReport: ChecksumReport | null = null;
  private held = 0;
  private behind = 0;
  private owed = 0;
  private rate = 1;
  private spareWindow: SpareWindow | null = null;
  private computers: MatchComputers | null = null;
  private readonly computerSink = {
    submit: (world: World, slot: number, command: WorldCommand): void => this.inbox.applyComputer(world, slot, command),
  };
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

  /** How fast the frame loop's clock should run, as a multiple of real time: see `lockstepRate`. */
  public get timeScale(): number {
    return this.rate;
  }

  /** True while ticks the clock asked for wait for a turn: draw the world as it is, not on the way to the next tick. */
  public get owesTicks(): boolean {
    return this.owed > 0;
  }

  /** The number of the last turn received; -1 before turn 0. */
  public get lastTurn(): number {
    return this.turns.lastTurn;
  }

  /** True once `stop` was called: no tick runs any more. */
  public get stopped(): boolean {
    return this.isStopped;
  }

  /**
   * True when after the last `run` the gate held back as many ticks as are kept owed: the game is waiting for turns,
   * longer than the moment a client close to the gate waits before each turn.
   */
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

  /** Lets `computers` play their slots, before every tick from now on. Call before the first tick, on every client alike. */
  public playComputers(computers: MatchComputers): void {
    this.computers = computers;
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
      this.step(world);
    }
    this.stop();
    return ticks;
  }

  /**
   * Runs `wanted` ticks of `world` (what the frame loop's clock asks for) and the ticks the gate held back before,
   * never past the gate, catching up at once when far behind it (see `lockstepTicks`), then sets `timeScale` from the
   * margin left (`clock` says what the clock did besides). Before each tick applies the commands due; after each tick
   * that ends a checksum period reports the checksum. Returns the ticks run; none once stopped. Call once per frame
   * or background step.
   */
  public run(world: World, wanted: number, pacing: LockstepPacing, clock: LockstepClock = STILL_CLOCK): number {
    if (this.isStopped) return 0;
    const { ticksPerTurn, checksumEveryTurns } = this.settings;
    const window = (this.spareWindow ??= new SpareWindow(pacing.spareWindowTicks));
    window.advanced(clock.extra);
    const toGate = this.turns.gateTick - world.tickCount;
    const pace = lockstepTicks({
      wanted,
      owed: this.owed,
      toGate,
      catchUp: lockstepCatchUp(window.spare, pacing),
      owedTicks: pacing.owedTicks,
    });
    const ticks = pace.ticks;
    this.owed = pace.owed;
    window.advanced(pace.extra);
    this.heldNow = pace.owed >= pacing.owedTicks;
    this.held += Math.max(0, wanted - ticks);
    this.behind = Math.max(this.behind, toGate);
    const period = checksumEveryTurns * ticksPerTurn;
    for (let i = 0; i < ticks; i++) {
      this.step(world);
      if (world.tickCount % period === 0) {
        this.lastReport = { tick: world.tickCount, checksum: worldChecksum(world) };
        this.outbox.reportChecksum(this.lastReport);
        this.recorder?.checksum(this.lastReport);
      }
    }
    // The clock may run up to a whole tick into the gate's own tick before it has to wait for the next turn.
    window.record(world.tickCount, this.turns.gateTick + 1 - world.tickCount - this.owed - clock.fraction);
    this.rate = lockstepRate(window.spare, pacing);
    return ticks;
  }

  /** One tick: the commands due, then what the computers decide on the world they leave, then the tick itself. */
  private step(world: World): void {
    this.inbox.applyDue(world);
    this.computers?.beforeTick(world, this.computerSink);
    world.tick();
  }
}
