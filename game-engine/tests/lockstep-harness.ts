// Test helpers for lockstep without a network: two sides, each a world played from its own slot with its own
// LockstepMatch, and a stand-in server that closes turns from the commands in arrival order and sends every turn to
// both sides.
import { type ChecksumReport, LockstepMatch } from '../src/multiplayer/lockstep-match';
import { LOCKSTEP_DEFAULTS } from '../src/multiplayer/lockstep-settings';
import type { PlayerCommand, WorldCommand } from '../src/sim/world-command';
import type { World } from '../src/sim/world';

const LIMITS = { slackTurns: 2, catchUpTicks: 20 };

/** What a side's player does each frame: looks at its own world and submits commands through `send`. */
export type Brain = (world: World, send: (command: WorldCommand) => void) => void;

/** One player's machine: its world, its match and the checksums it reported. */
export class Side {
  public readonly match: LockstepMatch;
  public readonly reports = new Map<number, number>();

  public constructor(
    public readonly world: World,
    server: Server,
    private readonly brain: Brain,
  ) {
    const slot = world.homeSlot;
    this.match = new LockstepMatch(LOCKSTEP_DEFAULTS, {
      sendCommand: (command) => server.arrive({ slot, command }),
      reportChecksum: (report: ChecksumReport) => this.reports.set(report.tick, report.checksum),
    });
  }

  /** The player acts, then the frame runs `wanted` ticks (capped at the gate, with catch-up). */
  public frame(wanted: number): void {
    this.brain(this.world, (command) => this.match.inbox.submit(this.world, this.world.homeSlot, command));
    this.match.run(this.world, wanted, LIMITS);
  }
}

/** The stand-in server: commands in arrival order, closed into numbered turns, delivered to every side. */
export class Server {
  private readonly arrived: PlayerCommand[] = [];
  private nextTurn = 0;
  public readonly sides: Side[] = [];

  /** A command reached the server. */
  public arrive(command: PlayerCommand): void {
    this.arrived.push(command);
  }

  /** Closes the next turn with everything that arrived since the last one and delivers it to every side. */
  public closeTurn(): void {
    const turn = { number: this.nextTurn++, commands: this.arrived.splice(0) };
    for (const side of this.sides) {
      const receipt = side.match.receive(turn);
      if (!receipt.ok) throw new Error(`turn ${turn.number} refused, expected ${receipt.expected}`);
    }
  }
}

/**
 * Plays both sides until each has run `ticks` ticks: per step the server closes a turn, then each side runs a frame of
 * an uneven size (side A 1–3 ticks, side B 3, 0, 2, 1, … so it lags and catches up). Calls `after` after every step.
 */
export function play(server: Server, ticks: number, after: () => void = () => {}): void {
  const [a, b] = server.sides;
  const bFrames = [3, 0, 2, 1, 0, 4, 2];
  for (let step = 0; a.world.tickCount < ticks || b.world.tickCount < ticks; step++) {
    if (step > ticks * 4) throw new Error('the sides stopped advancing');
    server.closeTurn();
    if (a.world.tickCount < ticks) a.frame(1 + (step % 3));
    if (b.world.tickCount < ticks) b.frame(bFrames[step % bFrames.length]);
    after();
  }
}
