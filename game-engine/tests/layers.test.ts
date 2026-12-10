import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_DIR = join(__dirname, '..', 'src');

/** Layers (top-level folders of `src`) that each layer must not import from; see the layer table in AGENTS.md. */
const FORBIDDEN: Readonly<Record<string, readonly string[]>> = {
  sim: ['render', 'game', 'ui', 'input', 'multiplayer', 'ai', 'i18n'],
  render: ['game', 'ui', 'input', 'multiplayer', 'ai', 'i18n'],
  ui: ['game', 'render', 'input', 'multiplayer', 'ai'],
  input: ['game', 'render', 'ui', 'sim', 'multiplayer', 'ai', 'i18n'],
  multiplayer: ['render', 'game', 'ui', 'input', 'ai', 'i18n'],
  ai: ['render', 'game', 'ui', 'input', 'multiplayer', 'i18n'],
  i18n: ['render', 'game', 'ui', 'input', 'multiplayer', 'ai'],
  audio: ['game', 'ui', 'input', 'multiplayer', 'ai', 'i18n'],
};

/** Every `.ts` file under `dir`, recursively. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith('.ts') ? [path] : [];
  });
}

/** The top-level `src` folder a path lies in, e.g. `render` for `src/render/buildings/keep-shape.ts`. */
function layerOf(path: string): string {
  return relative(SRC_DIR, path).split(sep)[0];
}

/** `file → imported layer` for every relative import that crosses into a forbidden layer. */
function violations(): string[] {
  const found: string[] = [];
  for (const file of sourceFiles(SRC_DIR)) {
    const forbidden = FORBIDDEN[layerOf(file)] ?? [];
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/\bfrom\s*['"](\.[^'"]*)['"]|\bimport\s*\(?\s*['"](\.[^'"]*)['"]/g)) {
      const target = layerOf(resolve(dirname(file), match[1] ?? match[2]));
      const name = relative(SRC_DIR, file).split(sep).join('/');
      if (forbidden.includes(target)) found.push(`${name} imports from ${target}`);
    }
  }
  return found;
}

describe('layer boundaries', () => {
  it('finds the source files', () => {
    expect(sourceFiles(SRC_DIR).length).toBeGreaterThan(40);
  });

  it('keeps sim and input on their own, render on sim only, ui on sim and i18n, and i18n on sim', () => {
    expect(violations()).toEqual([]);
  });

  it('lets src/audio read only the three-free peasant pose from src/render', () => {
    const audioDir = join(SRC_DIR, 'audio');
    const audioFiles = sourceFiles(audioDir);
    expect(audioFiles.length).toBeGreaterThan(0);
    for (const file of audioFiles) {
      const source = readFileSync(file, 'utf8');
      expect(source).not.toMatch(/from\s*['"]three['"]/);
      for (const match of source.matchAll(/\bfrom\s*['"](\.[^'"]*)['"]/g)) {
        const target = relative(SRC_DIR, resolve(dirname(file), match[1])).split(sep).join('/');
        if (target.startsWith('render/')) expect(target).toBe('render/peasant-pose');
      }
    }
    expect(readFileSync(join(SRC_DIR, 'render', 'peasant-pose.ts'), 'utf8')).not.toMatch(/from\s*['"]three['"]/);
  });

  it('keeps src/game from applying commands to a world directly; they go through the command inbox', () => {
    const direct = /\b(?:world|currentWorld\(\))\.apply\(/;
    expect(direct.test('world.apply(x)')).toBe(true);
    expect(direct.test('this.currentWorld().apply(x)')).toBe(true);
    const offenders = sourceFiles(join(SRC_DIR, 'game')).filter((file) => direct.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
