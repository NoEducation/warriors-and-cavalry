// How strong the raider waves are at each level: when they come and how big they grow.
import { COMBAT_CONFIG } from './combat-config';
import type { Level } from './level';

/**
 * One raider level's waves: wave n has floor(n * sizeTimes / sizeOver) + sizePlus raiders, floor(n * archersTimes /
 * archersOver) of them Archers.
 */
export interface RaidStrength {
  readonly firstWaveTicks: number;
  readonly waveIntervalTicks: number;
  readonly sizeTimes: number;
  readonly sizeOver: number;
  readonly sizePlus: number;
  readonly archersTimes: number;
  readonly archersOver: number;
}

/** The raider strength of each level; medium is the original raids. */
export const RAID_STRENGTHS: Readonly<Record<Level, RaidStrength>> = Object.freeze({
  easy: Object.freeze({ firstWaveTicks: 4200, waveIntervalTicks: 2400, sizeTimes: 2, sizeOver: 3, sizePlus: 1, archersTimes: 1, archersOver: 3 }),
  medium: Object.freeze({
    firstWaveTicks: COMBAT_CONFIG.firstWaveTicks,
    waveIntervalTicks: COMBAT_CONFIG.waveIntervalTicks,
    sizeTimes: 1,
    sizeOver: 1,
    sizePlus: 1,
    archersTimes: 1,
    archersOver: 2,
  }),
  hard: Object.freeze({ firstWaveTicks: 2400, waveIntervalTicks: 1500, sizeTimes: 3, sizeOver: 2, sizePlus: 2, archersTimes: 2, archersOver: 3 }),
});
