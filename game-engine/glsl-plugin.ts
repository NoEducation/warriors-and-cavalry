// The Vite plugin behind every `.glsl` import: the file's text as a string, with the files it includes pasted in.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { Plugin } from 'vite';

/** `#include "./other.glsl"` on a line of its own. three.js's own `#include <chunk>` is left for three.js. */
const INCLUDE = /^[ \t]*#include[ \t]+"([^"]+)"[ \t]*$/gm;

/** A shader's whole text and every file it came from. */
export interface AssembledShader {
  readonly text: string;
  readonly files: readonly string[];
}

/**
 * Reads the shader `file` and pastes in what it includes, at any depth; paths are relative to the including file. A file
 * is pasted once per shader, where it is first included, so shared pieces need no guards.
 */
export function assembleShader(file: string): AssembledShader {
  const files: string[] = [];
  const read = (path: string): string => {
    files.push(path);
    // A Windows checkout may have CRLF line ends.
    const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
    return text.replace(INCLUDE, (_line, name: string) => {
      const included = resolve(dirname(path), name);
      return files.includes(included) ? '' : read(included).trimEnd();
    });
  };
  return { text: read(resolve(file)), files };
}

/** Lets the code import shaders: `import fragment from './shaders/water/fragment.glsl'`. */
export function glslPlugin(): Plugin {
  return {
    name: 'glsl',
    load(id) {
      if (!id.endsWith('.glsl')) return null;
      const { text, files } = assembleShader(id);
      for (const file of files) this.addWatchFile(file);
      return { code: `export default ${JSON.stringify(text)};`, moduleType: 'js' };
    },
  };
}
