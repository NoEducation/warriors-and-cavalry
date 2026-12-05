import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_DIR = join(__dirname, '..', 'src');

/** Importing the SignalR client package. */
const SIGNALR_IMPORT = /from\s*['"]@microsoft\/signalr['"]/;

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, '');
}

/** The files under `src` (relative, forward slashes) whose code matches `pattern`, except `allowed` ones. */
function offenders(pattern: RegExp, allowed: (file: string) => boolean): string[] {
  return readdirSync(SRC_DIR, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts'))
    .map((file) => relative(SRC_DIR, join(SRC_DIR, file)).split(sep).join('/'))
    .filter((file) => !allowed(file) && pattern.test(stripComments(readFileSync(join(SRC_DIR, file), 'utf8'))))
    .sort();
}

describe('multiplayer rules', () => {
  it('recognises a SignalR import', () => {
    expect(SIGNALR_IMPORT.test("import * as signalR from '@microsoft/signalr'")).toBe(true);
    expect(SIGNALR_IMPORT.test("import * as Effect from 'effect/Effect'")).toBe(false);
  });

  it('imports @microsoft/signalr only in src/multiplayer/hub-connection.ts', () => {
    expect(offenders(SIGNALR_IMPORT, (file) => file === 'multiplayer/hub-connection.ts')).toEqual([]);
  });
});
