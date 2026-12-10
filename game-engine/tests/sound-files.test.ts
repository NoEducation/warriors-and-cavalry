import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SOUND_CUES, VOICE_CUES } from '../src/audio/sound-cue';
import { AMBIENCE_FILE, MUSIC_FILES, SFX_FILES, VOICE_FILES } from '../src/audio/sound-files';

const PUBLIC = join(__dirname, '..', 'public');
const AUDIO = join(PUBLIC, 'audio');
const licenses = readFileSync(join(AUDIO, 'LICENSES.md'), 'utf8');

/** Every URL the game asks for. */
function allSoundUrls(): string[] {
  return [
    ...Object.values(SFX_FILES).flat(),
    ...Object.values(VOICE_FILES).flatMap((cues) => Object.values(cues).flat()),
    ...Object.values(MUSIC_FILES).flat(),
    AMBIENCE_FILE,
  ];
}

/** Every file under `dir`, recursively. */
function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

describe('sound files', () => {
  it('lists files that exist, each with a CC0 row in LICENSES.md', () => {
    for (const url of allSoundUrls()) {
      expect(existsSync(join(PUBLIC, url)), url).toBe(true);
      const row = licenses.split(/\r?\n/).find((line) => line.startsWith(`| ${url.slice('/audio/'.length)} |`));
      expect(row, url).toBeDefined();
      expect(row).toMatch(/\| CC0 \|$/);
    }
  });

  it('ships no audio file the game does not use, and lists none that is not shipped', () => {
    const used = new Set(allSoundUrls().map((url) => url.slice('/audio/'.length)));
    const shipped = filesUnder(AUDIO)
      .map((file) => relative(AUDIO, file).split(sep).join('/'))
      .filter((file) => file !== 'LICENSES.md');
    expect(new Set(shipped)).toEqual(used);
  });

  it('gives every effect cue a file and every voice at least two', () => {
    for (const cue of SOUND_CUES) expect(SFX_FILES[cue].length, cue).toBeGreaterThanOrEqual(1);
    for (const kind of Object.values(VOICE_FILES)) for (const cue of VOICE_CUES) expect(kind[cue].length).toBeGreaterThanOrEqual(2);
  });

  it('keeps public/audio under 15 MB', () => {
    const bytes = filesUnder(AUDIO).reduce((sum, file) => sum + statSync(file).size, 0);
    expect(bytes).toBeLessThanOrEqual(15 * 1024 * 1024);
  });
});
