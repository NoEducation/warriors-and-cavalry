// The handles Game exposes on `window.__debug` in dev builds, for the browser console.
import type * as THREE from 'three';
import type { MatchLog } from '../multiplayer/match-log';
import type { SelfTestResult } from './determinism-self-test';
import type { World } from '../sim/world';
import type { Game } from './game';
import type { SimulationRunner } from './simulation-runner';

/** Handles exposed on `window.__debug` in dev builds, for the browser console. */
export interface DebugHandles {
  /**
   * `debug.admin()` shows the inspector and, in a local game, the admin menu with unlimited resources (`AdminInput`);
   * `debug.admin(false)` hides both and limits resources again.
   */
  readonly admin: (visible?: boolean) => void;
  readonly renderer: THREE.WebGLRenderer;
  readonly game: Game;
  /** The world currently shown; changes when a new map is loaded. */
  readonly world: World;
  /** Turns frame time into ticks; pause it to step the world by hand with `world.tick()`. */
  readonly runner: SimulationRunner;
  /** Runs the determinism self-test (seconds); its final checksum must equal Node's. */
  readonly selfTest: () => SelfTestResult;
  /** The online match being played, when there is one. */
  match?: MatchDebug;
}

/** An online match's state, read live: where the turns and the simulation are, and how the connection does. */
export interface MatchDebug {
  readonly slot: number;
  /** The last turn received; -1 before turn 0. */
  readonly lastTurn: number;
  /** The tick the simulation may not reach yet. */
  readonly gateTick: number;
  readonly tickCount: number;
  /** Ticks between the simulation and the gate. */
  readonly ticksBehind: number;
  readonly lastChecksum: { readonly tick: number; readonly checksum: number } | null;
  readonly pingMs: number | null;
  /** Every tick the gate held back so far (the game waited for turns). */
  readonly heldTicks: number;
  /** The farthest the simulation was behind the gate, in ticks. */
  readonly maxBehind: number;
  /** Malformed commands skipped from received turns. */
  readonly droppedCommands: number;
  /** Makes this player's world differ on purpose, to see the desync panel. */
  readonly desync: () => void;
  /** The match log so far. */
  readonly matchLog: () => MatchLog;
  /** Saves the match log as a file. */
  readonly downloadMatchLog: () => void;
}

declare global {
  interface Window {
    __debug?: DebugHandles;
    /** The same handles under the name that is quicker to type. */
    debug?: DebugHandles;
  }
}
