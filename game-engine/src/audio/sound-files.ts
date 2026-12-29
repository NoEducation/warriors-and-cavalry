// Which files under `public/audio/` sound each cue, voice, music mood and the ambience. Listed in LICENSES.md. Formats
// are OGG, WAV, FLAC and MP3 as their sources came; every current browser decodes all four.
import type { SoundCue, VoiceCue } from './sound-cue';

/** The files `/audio/<folder>/<name>-1.<ext>` … `-N`, one extension per variant. */
function variants(folder: string, name: string, extensions: readonly string[]): readonly string[] {
  return extensions.map((ext, i) => `/audio/${folder}/${name}-${i + 1}.${ext}`);
}

/** One to five variants of every map and match sound. */
export const SFX_FILES: Readonly<Record<SoundCue, readonly string[]>> = Object.freeze({
  axe: variants('sfx', 'axe', ['ogg', 'ogg', 'ogg', 'ogg', 'ogg']),
  pick: variants('sfx', 'pick', ['ogg', 'ogg', 'ogg', 'ogg']),
  hammer: variants('sfx', 'hammer', ['ogg', 'ogg', 'ogg', 'ogg']),
  hoe: variants('sfx', 'hoe', ['ogg', 'ogg', 'ogg', 'ogg']),
  treeFall: variants('sfx', 'tree-fall', ['ogg', 'ogg']),
  bowLoose: variants('sfx', 'bow', ['wav', 'wav', 'wav']),
  arrowHit: variants('sfx', 'arrow-hit', ['ogg', 'ogg', 'wav']),
  spearHit: variants('sfx', 'spear-hit', ['wav', 'wav', 'wav']),
  death: variants('sfx', 'death', ['wav', 'wav', 'wav', 'wav']),
  buildingPlaced: variants('sfx', 'build', ['ogg', 'ogg']),
  wallPlaced: variants('sfx', 'wall', ['ogg', 'ogg']),
  buildingDestroyed: variants('sfx', 'collapse', ['ogg', 'ogg']),
  raidHorn: variants('sfx', 'horn', ['ogg']),
  victory: variants('sfx', 'victory', ['ogg']),
  defeat: variants('sfx', 'defeat', ['ogg']),
});

/** The soldiers that speak. */
export type VoicedKind = 'spearman' | 'archer';

/** Wordless soldier voices: grunts and shouts, the same in every language. */
export const VOICE_FILES: Readonly<Record<VoicedKind, Readonly<Record<VoiceCue, readonly string[]>>>> = Object.freeze({
  spearman: {
    select: variants('voices/wordless', 'spearman-select', ['flac', 'flac']),
    move: variants('voices/wordless', 'spearman-move', ['flac', 'flac']),
    attack: variants('voices/wordless', 'spearman-attack', ['flac', 'flac', 'flac']),
  },
  archer: {
    select: variants('voices/wordless', 'archer-select', ['flac', 'flac']),
    move: variants('voices/wordless', 'archer-move', ['flac', 'flac']),
    attack: variants('voices/wordless', 'archer-attack', ['flac', 'flac', 'flac', 'flac']),
  },
});

/** The tracks of each music mood, streamed. */
export const MUSIC_FILES: Readonly<Record<'menu' | 'peace' | 'battle', readonly string[]>> = Object.freeze({
  menu: ['/audio/music/banners-at-dawn.mp3'],
  peace: ['/audio/music/market-morning.mp3', '/audio/music/the-long-road.mp3', '/audio/music/evening-by-the-river.mp3'],
  battle: ['/audio/music/hold-the-walls.mp3', '/audio/music/ride-of-the-cavalry.mp3'],
});

/** The outdoor bed under everything while a world is shown. */
export const AMBIENCE_FILE = '/audio/ambience/outdoors.mp3';
