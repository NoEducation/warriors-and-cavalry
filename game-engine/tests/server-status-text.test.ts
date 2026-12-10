import { describe, expect, it } from 'vitest';
import { serverStatusState, serverStatusText } from '../src/game/server-status-text';
import { EN, PL } from '../src/i18n/messages';

describe('server status text', () => {
  it('says it is checking before the probe answers', () => {
    expect(serverStatusText(null)(EN)).toBe('Server: checking…');
    expect(serverStatusText(null)(PL)).toBe('Serwer: sprawdzanie…');
    expect(serverStatusState(null)).toBe('checking');
  });

  it('shows the rounded ping when online', () => {
    expect(serverStatusText({ state: 'online', pingMs: 12.6 })(EN)).toBe('Server connected · 13 ms');
    expect(serverStatusText({ state: 'online', pingMs: 12.6 })(PL)).toBe('Serwer połączony · 13 ms');
    expect(serverStatusState({ state: 'online', pingMs: 12.6 })).toBe('online');
  });

  it('says online play is unavailable when offline, whatever the reason', () => {
    expect(serverStatusText({ state: 'offline', reason: 'timed out' })(EN)).toBe('Server not running: online play unavailable');
    expect(serverStatusText({ state: 'offline', reason: 'x' })(PL)).toBe('Serwer nie działa: gra online niedostępna');
    expect(serverStatusState({ state: 'offline', reason: 'x' })).toBe('offline');
  });
});
