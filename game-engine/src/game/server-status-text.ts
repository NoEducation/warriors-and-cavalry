// What the start menu says about the game server, from the probe's result (null while it is still checking).
import type { TextPick } from '../i18n/messages';
import type { ServerStatus } from '../multiplayer/server-probe';

/** How the menu's server line looks: still checking, the server answered, or it did not. */
export type ServerStatusState = 'checking' | 'online' | 'offline';

/** The menu's server line for `status`; null means the probe has not answered yet. */
export function serverStatusText(status: ServerStatus | null): TextPick {
  if (status === null) return (m) => m.menu.server.checking;
  if (status.state === 'online') {
    const pingMs = Math.round(status.pingMs);
    return (m) => m.menu.server.connected(pingMs);
  }
  return (m) => m.menu.server.offline;
}

/** The look of the menu's server line for `status`; null means the probe has not answered yet. */
export function serverStatusState(status: ServerStatus | null): ServerStatusState {
  return status === null ? 'checking' : status.state;
}
