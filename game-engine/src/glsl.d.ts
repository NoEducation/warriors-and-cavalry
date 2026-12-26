/** A shader file's text, with its includes pasted in by `glsl-plugin.ts`. */
declare module '*.glsl' {
  const text: string;
  export default text;
}
