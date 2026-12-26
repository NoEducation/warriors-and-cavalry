import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO = join(__dirname, '..', '..');
/** Where code that draws lives: the game, and the trailer filmed with it. */
const FOLDERS = [join(REPO, 'game-engine', 'src'), join(REPO, 'docs', 'promo', 'trailer')];

/** What GLSL has and TypeScript does not: typed declarations, vector constructors, built-in variables, the editor tag. */
const GLSL = new RegExp(
  [
    String.raw`\b(?:void|float|int|bool|[biu]?vec[234]|mat[234])\s+\w+\s*[=;(,]`,
    String.raw`\b(?:uniform|varying|attribute)\s+(?:(?:lowp|mediump|highp)\s+)?(?:float|int|bool|[biu]?vec[234]|mat[234]|sampler\w+)\b`,
    String.raw`\b(?:[biu]?vec[234]|mat[234])\(`,
    String.raw`\bgl_[A-Z]\w+`,
    String.raw`\b(?:diffuseColor|transformed|transformedNormal|reflectedLight)(?:\.\w+)?\s*[-+*/]?=`,
    String.raw`/\*\s*glsl\s*\*/`,
  ].join('|'),
);

/** Every file under `dir` whose name ends in `extension`, recursively. */
function filesUnder(dir: string, extension: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return filesUnder(path, extension);
    return entry.name.endsWith(extension) ? [path] : [];
  });
}

const all = (extension: string): string[] => FOLDERS.flatMap((dir) => filesUnder(dir, extension));
const nameOf = (path: string): string => relative(REPO, path).split(sep).join('/');

describe('shader files', () => {
  it('recognises GLSL, and not the TypeScript that puts it into a material', () => {
    for (const glsl of ['uniform highp sampler2D m;', 'vec3 n = normalize(vNormal);', 'void main() {', 'c *= vec3(1.0);', 'diffuseColor.rgb *= shade;']) {
      expect(glsl).toMatch(GLSL);
    }
    expect("shader.vertexShader = head + shader.vertexShader.replace('#include <begin_vertex>', body);").not.toMatch(GLSL);
    expect('public render(): void {').not.toMatch(GLSL);
  });

  it('no TypeScript file holds GLSL: it lives in .glsl files (AGENTS.md, Rendering)', () => {
    const files = all('.ts');
    expect(files.length).toBeGreaterThan(40);
    const offenders = files.flatMap((file) => {
      const found = GLSL.exec(readFileSync(file, 'utf8'));
      return found ? [`${nameOf(file)}: ${found[0]}`] : [];
    });
    expect(offenders).toEqual([]);
  });

  it('every .glsl file is named in kebab-case and imported or included somewhere', () => {
    const shaders = all('.glsl');
    expect(shaders.length).toBeGreaterThan(0);
    const used = new Set([...all('.ts'), ...shaders].flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/(?:\bfrom '|^#include ")([^'"]+\.glsl)['"]/gm)].map((match) => resolve(dirname(file), match[1]))));
    expect(shaders.filter((file) => !used.has(file)).map(nameOf)).toEqual([]);
    expect(shaders.filter((file) => !/^[a-z0-9]+(-[a-z0-9]+)*\.glsl$/.test(basename(file))).map(nameOf)).toEqual([]);
  });
});
