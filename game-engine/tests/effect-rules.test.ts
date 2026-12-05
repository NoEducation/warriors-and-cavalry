import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_DIR = join(__dirname, '..', 'src');

/** Asynchronous code outside Effect: all of it goes through Effect (`Effect.callback`, `Effect.sleep`, fibers). */
const PROMISE_CODE = /\basync\b|(?<!\.)\bawait\b|\bPromise\b|\.then\(/;
/** Running an effect: only the edge where events enter (`src/main.ts` and `src/game/`) may. */
const RUNS_EFFECT = /\bEffect\.run\w*\(|\bManagedRuntime\b|\bRuntime\.run\w*\(/;
/** Importing the whole `effect` package (slow to load): import each module by path, `effect/Effect`. */
const BARREL_IMPORT = /\bfrom\s*['"]effect['"]/;

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, '');
}

/** Every `.ts` file under `dir`, as a path relative to `src` with forward slashes. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts'))
    .map((file) => relative(SRC_DIR, join(dir, file)).split(sep).join('/'))
    .sort();
}

/** The files under `src` whose code (comments aside) matches `pattern`. */
function offenders(pattern: RegExp, allowed: (file: string) => boolean = () => false): string[] {
  return sourceFiles(SRC_DIR).filter(
    (file) => !allowed(file) && pattern.test(stripComments(readFileSync(join(SRC_DIR, file), 'utf8'))),
  );
}

describe('Effect rules', () => {
  it('recognises the patterns they look for', () => {
    for (const code of ['async function f() {}', 'await x', 'new Promise((r) => r())', 'p.then(f)', 'Promise<void>']) {
      expect(PROMISE_CODE.test(code), code).toBe(true);
    }
    expect(PROMISE_CODE.test('Effect.callback((resume) => resume(Effect.void))')).toBe(false);
    // Effect's own API named await (Deferred.await, Latch.await) is not JavaScript's await.
    expect(PROMISE_CODE.test('Deferred.await(started)')).toBe(false);
    expect(RUNS_EFFECT.test('Effect.runFork(app)')).toBe(true);
    expect(RUNS_EFFECT.test('Effect.runSync(x)')).toBe(true);
    expect(BARREL_IMPORT.test("import { Effect } from 'effect'")).toBe(true);
    expect(BARREL_IMPORT.test("import * as Effect from 'effect/Effect'")).toBe(false);
  });

  it('keeps asynchronous code in Effect: no async, await, Promise or .then in src', () => {
    expect(offenders(PROMISE_CODE)).toEqual([]);
  });

  it('runs effects only at the edge: src/main.ts and src/game/', () => {
    expect(offenders(RUNS_EFFECT, (file) => file === 'main.ts' || file.startsWith('game/'))).toEqual([]);
  });

  it("imports Effect modules by path, never the whole 'effect' package", () => {
    expect(offenders(BARREL_IMPORT)).toEqual([]);
  });
});
