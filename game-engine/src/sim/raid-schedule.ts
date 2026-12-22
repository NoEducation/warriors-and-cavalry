// When raider waves come and how big they are: a timer that runs only while a Keep stands, and the Keep's fall.
import { RAID_STRENGTHS, type RaidStrength } from './raid-strength';

/** What the HUD shows of the raids. */
export interface RaidView {
  /** Waves sent since the current Keep was built (0 before the first). */
  readonly wave: number;
  /** Ticks until the next wave; null while no Keep stands. */
  readonly ticksToNextWave: number | null;
  /** True after raiders wrecked the last Keep, until a Keep stands again. */
  readonly keepFallen: boolean;
  readonly raidersAlive: number;
}

export function waveEvent(n: number): 'pincer' | 'elite' | 'raid' {
  return n % 10 === 0 ? 'pincer' : n % 5 === 0 ? 'elite' : 'raid';
}

/** Raiders in wave `n` (from 1) at `strength`. */
export function waveSize(n: number, strength: RaidStrength = RAID_STRENGTHS.medium): number {
  return Math.floor((n * strength.sizeTimes) / strength.sizeOver) + strength.sizePlus;
}

/** Archers among wave `n`'s raiders at `strength`, never more than the wave's size; the rest are melee fighters. */
export function waveArchers(n: number, strength: RaidStrength = RAID_STRENGTHS.medium): number {
  return Math.min(waveSize(n, strength), Math.floor((n * strength.archersTimes) / strength.archersOver));
}

export class RaidSchedule {
  private waves = 0;
  /** Ticks to the next wave; -1 while no Keep stands. */
  private countdown = -1;
  private fallen = false;

  /** A schedule timed by `strength`; by default the medium (original) raids. */
  public constructor(private readonly raidStrength: RaidStrength = RAID_STRENGTHS.medium) {}

  /** The strength this schedule follows. */
  public get strength(): RaidStrength {
    return this.raidStrength;
  }

  /** Waves sent since the current Keep was built. */
  public get wave(): number {
    return this.waves;
  }

  /** Ticks until the next wave; null while no Keep stands. */
  public get ticksToNextWave(): number | null {
    return this.countdown < 0 ? null : this.countdown;
  }

  /** True after raiders wrecked the last Keep, until a Keep stands again. */
  public get keepFallen(): boolean {
    return this.fallen;
  }

  /** Call when a Keep is added: with none standing before, the count starts over at wave 0 and a full grace time. */
  public keepBuilt(): void {
    if (this.countdown >= 0) return;
    this.waves = 0;
    this.countdown = this.raidStrength.firstWaveTicks;
    this.fallen = false;
  }

  /** Call when the last Keep is gone; `wrecked` when raiders destroyed it (a defeat), not the player. */
  public keepLost(wrecked: boolean): void {
    this.countdown = -1;
    if (wrecked) this.fallen = true;
  }

  /** Counts one tick down while a Keep stands; returns the number of the wave due now, else 0. */
  public tick(): number {
    if (this.countdown < 0 || --this.countdown > 0) return 0;
    this.countdown = this.raidStrength.waveIntervalTicks;
    return ++this.waves;
  }
}
