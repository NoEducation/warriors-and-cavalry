// Whether this build carries the dev aids: `window.__debug`, the match log download and `?selftest`. Vite sets
// `__DEV_AIDS__` (vite.config.ts): on for the dev server and for builds with `DEV_AIDS=true` (a debug build by hand), off for
// PROD builds, which then drop the aids' code entirely.

declare const __DEV_AIDS__: boolean | undefined;

/** True when the dev aids are compiled into this build. */
export const DEV_AIDS: boolean = typeof __DEV_AIDS__ === 'boolean' ? __DEV_AIDS__ : false;
