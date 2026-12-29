// The sounds the world makes and the soldier voices, named by what happened; the files for each are in `sound-files.ts`.

/** A sound made by something happening on the map, or by the match itself (horn, victory, defeat). */
export const SoundCue = {
  Axe: 'axe',
  Pick: 'pick',
  Hammer: 'hammer',
  Hoe: 'hoe',
  TreeFall: 'treeFall',
  BowLoose: 'bowLoose',
  ArrowHit: 'arrowHit',
  SpearHit: 'spearHit',
  Death: 'death',
  BuildingPlaced: 'buildingPlaced',
  WallPlaced: 'wallPlaced',
  BuildingDestroyed: 'buildingDestroyed',
  RaidHorn: 'raidHorn',
  Victory: 'victory',
  Defeat: 'defeat',
} as const;
export type SoundCue = (typeof SoundCue)[keyof typeof SoundCue];

/** Every sound cue. */
export const SOUND_CUES: readonly SoundCue[] = Object.freeze(Object.values(SoundCue));

/** Cues heard wherever the camera is: they have no place on the map. */
export const GLOBAL_CUES: ReadonlySet<SoundCue> = new Set<SoundCue>([SoundCue.RaidHorn, SoundCue.Victory, SoundCue.Defeat]);

/** What a soldier says: when selected, when sent somewhere, when sent to attack. */
export const VoiceCue = { Select: 'select', Move: 'move', Attack: 'attack' } as const;
export type VoiceCue = (typeof VoiceCue)[keyof typeof VoiceCue];

/** Every voice cue. */
export const VOICE_CUES: readonly VoiceCue[] = Object.freeze(Object.values(VoiceCue));
