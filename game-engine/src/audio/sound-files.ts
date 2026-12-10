// Which files under `public/audio/` sound each cue, voice, music mood and the ambience. Listed in LICENSES.md.
import type { SoundCue, VoiceCue } from './sound-cue';

/** `count` numbered variants `/audio/<folder>/<name>-1.ogg` … */
function variants(folder: string, name: string, count: number): readonly string[] {
  return Array.from({ length: count }, (_, i) => `/audio/${folder}/${name}-${i + 1}.ogg`);
}

/** Two to four variants of every map and match sound. */
export const SFX_FILES: Readonly<Record<SoundCue, readonly string[]>> = Object.freeze({
  axe: variants('sfx', 'axe', 3),
  pick: variants('sfx', 'pick', 3),
  hoe: variants('sfx', 'hoe', 2),
  treeFall: variants('sfx', 'tree-fall', 2),
  bowLoose: variants('sfx', 'bow', 3),
  arrowHit: variants('sfx', 'arrow-hit', 3),
  spearHit: variants('sfx', 'spear-hit', 3),
  death: variants('sfx', 'death', 4),
  buildingPlaced: variants('sfx', 'build', 2),
  wallPlaced: variants('sfx', 'wall', 2),
  buildingDestroyed: variants('sfx', 'collapse', 2),
  raidHorn: variants('sfx', 'horn', 1),
  victory: variants('sfx', 'victory', 1),
  defeat: variants('sfx', 'defeat', 1),
});

/** The soldiers that speak. */
export type VoicedKind = 'spearman' | 'archer';

/** Wordless soldier voices: grunts and shouts, the same in every language. */
export const VOICE_FILES: Readonly<Record<VoicedKind, Readonly<Record<VoiceCue, readonly string[]>>>> = Object.freeze({
  spearman: {
    select: variants('voices/wordless', 'spearman-select', 3),
    move: variants('voices/wordless', 'spearman-move', 3),
    attack: variants('voices/wordless', 'spearman-attack', 3),
  },
  archer: {
    select: variants('voices/wordless', 'archer-select', 3),
    move: variants('voices/wordless', 'archer-move', 3),
    attack: variants('voices/wordless', 'archer-attack', 3),
  },
});

/** The tracks of each music mood, streamed. */
export const MUSIC_FILES: Readonly<Record<'menu' | 'peace' | 'battle', readonly string[]>> = Object.freeze({
  menu: variants('music', 'menu', 1),
  peace: variants('music', 'peace', 3),
  battle: variants('music', 'battle', 1),
});

/** The outdoor bed under everything while a world is shown. */
export const AMBIENCE_FILE = '/audio/ambience/outdoors.ogg';
