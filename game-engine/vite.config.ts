import { execSync } from 'node:child_process';
import { defineConfig, type ProxyOptions } from 'vite';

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
  const git = (args: string): string => execSync(`git ${args}`, { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  try {
    const commit = git('rev-parse --short HEAD');
    return git('status --porcelain -- .') === '' ? commit : `${commit}-dirty`;
  } catch {
    return 'dev';
  }
}

export default defineConfig({
  define: { __BUILD_ID__: JSON.stringify(buildId()) },
  server: { proxy: hubProxy(process.env.services__server__http__0) },
});
