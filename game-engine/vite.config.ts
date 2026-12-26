import { execSync } from 'node:child_process';
import { defineConfig, type ProxyOptions } from 'vite';
import { glslPlugin } from './glsl-plugin.ts';

/**
 * The dev-server proxy that forwards `/hubs` (the server's SignalR hubs, WebSockets included) to the game server, so
 * the browser only ever talks to the game's own origin. `serverUrl` is the server address Aspire passes to
 * `npm run dev` when the game runs under the backend AppHost; without it (plain `npm run dev`) there is no proxy.
 */
export function hubProxy(serverUrl: string | undefined): Record<string, ProxyOptions> | undefined {
  if (!serverUrl) return undefined;
  return { '/hubs': { target: serverUrl, ws: true, changeOrigin: true } };
}

/**
 * This build's id for the multiplayer `Hello`: the game's git commit, with `-dirty` when `game-engine/` has uncommitted
 * changes, or `dev` without git (docs/multiplayer-protocol.md, *Builds*).
 */
export function buildId(): string {
  const git = (args: string): string => execSync(`git ${args}`, { cwd: import.meta.dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  try {
    const commit = git('rev-parse --short HEAD');
    return git('status --porcelain -- .') === '' ? commit : `${commit}-dirty`;
  } catch {
    return 'dev';
  }
}

/**
 * The build id to bake in: `BUILD_ID` when CI sets it (a Docker build has no `.git`), else what git says. Blank counts
 * as unset, so an empty variable never makes every build report the same id.
 */
export function resolveBuildId(fromEnv: string | undefined, fromGit: () => string): string {
  const trimmed = fromEnv?.trim();
  return trimmed ? trimmed : fromGit();
}

/**
 * Whether the dev aids (`window.__debug`, the match log download, `?selftest`) are compiled in: always for the dev
 * server (and Vitest, which runs as `serve`), and in a build only when `DEV_AIDS` is exactly `true` (a debug build by hand).
 */
export function devAidsEnabled(command: 'serve' | 'build', flag: string | undefined): boolean {
  return command === 'serve' || flag === 'true';
}

export default defineConfig(({ command }) => ({
  plugins: [glslPlugin()],
  // Workers are bundled on their own, with their own plugins: the map generator's reaches the terrain material.
  worker: { plugins: () => [glslPlugin()] },
  define: {
    __BUILD_ID__: JSON.stringify(resolveBuildId(process.env.BUILD_ID, buildId)),
    __DEV_AIDS__: JSON.stringify(devAidsEnabled(command, process.env.DEV_AIDS)),
  },
  server: { proxy: hubProxy(process.env.services__server__http__0) },
}));
