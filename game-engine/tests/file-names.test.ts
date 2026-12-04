import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');

/** Lowercase words joined by hyphens, each dot-separated part alike: `world-loader.ts`, `felling.render.test.ts`. */
const KEBAB_CASE = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)*\.ts$/;

/** Every `.ts` file under `dir`, recursively, relative to the project root. */
function typeScriptFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return typeScriptFiles(path);
    return entry.name.endsWith('.ts') ? [relative(ROOT, path).split(sep).join('/')] : [];
  });
}

describe('file names', () => {
  it('every TypeScript file in src/ and tests/ is named in kebab-case', () => {
    const files = [...typeScriptFiles(join(ROOT, 'src')), ...typeScriptFiles(join(ROOT, 'tests'))];
    const offenders = files.filter((file) => !KEBAB_CASE.test(file.split('/').pop() ?? ''));
    expect(offenders).toEqual([]);
  });
});
