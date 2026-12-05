// What the start menu says about the game server, from the probe's result (null while it is still checking).
import type { ServerStatus } from '../multiplayer/server-probe';

/** How the menu's server line looks: still checking, the server answered, or it did not. */
export type ServerStatusState = 'checking' | 'online' | 'offline';

/** The menu's server line for `status`; null means the probe has not answered yet. */
export function serverStatusText(status: ServerStatus | null): string {
  if (status === null) return 'Server: checking…';
  if (status.state === 'online') return `Server connected · ${Math.round(status.pingMs)} ms`;
  return 'Server not running: online play unavailable';
}

/** The look of the menu's server line for `status`; null means the probe has not answered yet. */
export function serverStatusState(status: ServerStatus | null): ServerStatusState {
  return status === null ? 'checking' : status.state;
}
