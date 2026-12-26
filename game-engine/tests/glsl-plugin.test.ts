import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { assembleShader } from '../glsl-plugin';
import waterFragment from '../src/render/shaders/water/fragment.glsl';

let dir = '';

/** Writes the shader file `name` and returns its path. */
function shader(name: string, text: string): string {
  const path = join(dir, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return path;
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'glsl-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('assembleShader', () => {
  it('pastes in included files, each path relative to the file that names it', () => {
    const hash = shader('shared/hash.glsl', 'float hash();\n');
    const noise = shader('shared/noise.glsl', '#include "./hash.glsl"\nfloat noise();\n');
    const main = shader('sea/fragment.glsl', '#include "../shared/noise.glsl"\nvoid main() {}\n');
    expect(assembleShader(main)).toEqual({ text: 'float hash();\nfloat noise();\nvoid main() {}\n', files: [main, noise, hash] });
  });

  it('pastes a file once, however often it is included', () => {
    shader('a.glsl', '#include "./b.glsl"\nA\n');
    shader('b.glsl', '#include "./a.glsl"\nB\n');
    const main = shader('main.glsl', '#include "./a.glsl"\n#include "./b.glsl"\nmain\n');
    expect(assembleShader(main).text.split('\n').filter((line) => line !== '')).toEqual(['B', 'A', 'main']);
  });

  it("leaves three.js's own includes and comments alone", () => {
    const text = '// see #include "./missing.glsl"\n#include <fog_vertex>\n';
    expect(assembleShader(shader('main.glsl', text)).text).toBe(text);
  });

  it('reads files with Windows line ends', () => {
    shader('a.glsl', 'A\r\n');
    expect(assembleShader(shader('main.glsl', '#include "./a.glsl"\r\nmain\r\n')).text).toBe('A\nmain\n');
  });

  it('fails when an included file is missing', () => {
    expect(() => assembleShader(shader('main.glsl', '#include "./missing.glsl"\n'))).toThrow('missing.glsl');
  });
});

describe('importing a .glsl file', () => {
  it('gives its text with the includes pasted in', () => {
    expect(waterFragment).toContain('vec3 waves(vec2 p, float pixel)');
    expect(waterFragment).toContain('varying vec2 vSeaUv;');
    expect(waterFragment).not.toMatch(/^\s*#include\s+"/m);
  });
});
