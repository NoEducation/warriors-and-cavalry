// Player-facing text lives in src/i18n/ in English and Polish; widgets and game code never write it themselves.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_DIR = join(__dirname, '..', 'src');

/** The folders whose code puts text on screen. */
const SCANNED = ['ui', 'game'];

/** Developer-only files: their text stays English (the self-test page, debug tools). */
const EXEMPT = new Set([
  'game/admin-input.ts',
  'ui/admin-panel.ts',
  'game/dev-aids.ts',
  'game/debug-handles.ts',
  'game/match-debug-tools.ts',
  'game/self-test-page.ts',
  'game/self-test-script.ts',
  'game/determinism-self-test.ts',
]);

/**
 * The rest of a literal opened by quote group `group` that holds a word: two letters in a row outside any `${…}`.
 * Symbols such as '✕', a key name such as 'R' and empty strings are not text.
 */
function words(group: number): string {
  return `(?:\\$\\{[^}]*\\}|(?!\\${group})[^$])*?\\p{L}{2}`;
}

/** A string or template literal with words put on screen: as an element's text, title or placeholder. */
const LITERAL_TEXT = new RegExp(
  String.raw`\b(?:textContent|innerText|title|placeholder)\s*=\s*(['"\x60])${words(1)}|` +
    String.raw`setAttribute\(\s*['"](?:aria-label|title|placeholder)['"]\s*,\s*(['"\x60])${words(2)}`,
  'u',
);

/** Words written by CSS (`content: 'Slot '`), which no language change reaches. */
const CSS_WORDS = /\bcontent:\s*(['"])(?:(?!\1).)*?\p{L}{2}/u;

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, '');
}

/** Every file under the scanned folders ending in `extension`, relative to `src` with forward slashes. */
function files(extension: string): string[] {
  return SCANNED.flatMap((folder) =>
    readdirSync(join(SRC_DIR, folder), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith(extension))
      .map((file) => relative(SRC_DIR, join(SRC_DIR, folder, file)).split(sep).join('/')),
  ).sort();
}

/** The lines (file:line: code) that write literal words. */
function offenders(extension: string, pattern: RegExp): string[] {
  return files(extension)
    .filter((file) => !EXEMPT.has(file))
    .flatMap((file) =>
      stripComments(readFileSync(join(SRC_DIR, file), 'utf8'))
        .split('\n')
        .flatMap((line, index) => (pattern.test(line) ? [`${file}:${index + 1}: ${line.trim()}`] : [])),
    );
}

describe('player-facing text', () => {
  it('recognises literal text', () => {
    expect(LITERAL_TEXT.test("el.textContent = 'Start'")).toBe(true);
    expect(LITERAL_TEXT.test('el.textContent = `Seed: ${s}`')).toBe(true);
    expect(LITERAL_TEXT.test("button.setAttribute('aria-label', 'Close')")).toBe(true);
    expect(LITERAL_TEXT.test("el.textContent = ''")).toBe(false);
    expect(LITERAL_TEXT.test('el.textContent = text')).toBe(false);
    expect(LITERAL_TEXT.test("close.textContent = '✕'")).toBe(false);
    expect(LITERAL_TEXT.test('el.textContent = `${a}/${b}`')).toBe(false);
    expect(LITERAL_TEXT.test("hint.textContent = 'R'")).toBe(false);
    expect(CSS_WORDS.test("content: 'Slot ' counter(slot);")).toBe(true);
    expect(CSS_WORDS.test("content: '\\2610';")).toBe(false);
    expect(CSS_WORDS.test("content: attr(data-slot) ' ' counter(slot);")).toBe(false);
  });

  it('keeps player-facing text in src/i18n', () => {
    expect(offenders('.ts', LITERAL_TEXT)).toEqual([]);
  });

  it('keeps words out of CSS content', () => {
    expect(offenders('.css', CSS_WORDS)).toEqual([]);
  });
});
