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

export default defineConfig({
  server: { proxy: hubProxy(process.env.services__server__http__0) },
});
