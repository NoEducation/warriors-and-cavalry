// Which build of the game this is, so a lobby admits only players who simulate exactly alike. Vite puts the git commit
// in `__BUILD_ID__` when it starts or builds (vite.config.ts); without it (no git) the build is "dev".

declare const __BUILD_ID__: string | undefined;

/** This client's build: its git commit (with `-dirty` for uncommitted changes), or `dev`. */
export const BUILD_ID: string = typeof __BUILD_ID__ === 'string' && __BUILD_ID__ !== '' ? __BUILD_ID__ : 'dev';
