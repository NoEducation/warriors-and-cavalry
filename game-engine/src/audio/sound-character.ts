// How each sound of the map should come across: how loud, how much repeats differ, and how many are heard at once.
import type { SoundCue } from './sound-cue';

/** The character of one cue. */
export interface SoundCharacter {
  /** The loudness its files are brought to, in dBFS (`loudnessOf`); everyday work lies low, danger stands out. */
  readonly loudness: number;
  /** Each play is quieter by a random amount up to this, in decibels: no two blows land alike. */
  readonly softer: number;
  /** Each play's speed is 1 ± up to this. */
  readonly pitchJitter: number;
  /** Each play starts up to this many seconds late, so workers who strike in the same tick are not heard as one. */
  readonly lateSeconds: number;
  /** Plays of this cue at once. */
  readonly atOnce: number;
}

/** Tools at work: a quiet, uneven background, heard for as long as the kingdom lives. */
const work = (loudness: number): SoundCharacter => ({ loudness, softer: 5, pitchJitter: 0.08, lateSeconds: 0.09, atOnce: 2 });
/** Blows of a fight, over in an instant. */
const fight = (loudness: number): SoundCharacter => ({ loudness, softer: 3, pitchJitter: 0.07, lateSeconds: 0.05, atOnce: 4 });
/** Things that happen once: a tree or a building falls, a building goes up. */
const single = (loudness: number): SoundCharacter => ({ loudness, softer: 1.5, pitchJitter: 0.05, lateSeconds: 0, atOnce: 3 });
/** Signals of the match itself, always the same. */
const signal = (loudness: number): SoundCharacter => ({ loudness, softer: 0, pitchJitter: 0, lateSeconds: 0, atOnce: 1 });

/** Frozen; tune by editing the source. */
export const SOUND_CHARACTER: Readonly<Record<SoundCue, SoundCharacter>> = Object.freeze({
  axe: work(-18),
  pick: work(-20),
  hammer: work(-20),
  hoe: work(-20),
  treeFall: single(-17),
  bowLoose: fight(-20),
  arrowHit: fight(-20),
  spearHit: fight(-17),
  death: fight(-15),
  buildingPlaced: single(-18),
  wallPlaced: single(-17),
  buildingDestroyed: single(-13),
  raidHorn: signal(-12),
  victory: signal(-12),
  defeat: signal(-12),
});

/** The loudness soldiers' voices are brought to, in dBFS. */
export const VOICE_LOUDNESS = -13;
