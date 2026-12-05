import { describe, expect, it } from 'vitest';
import { serverStatusState, serverStatusText } from '../src/game/server-status-text';

describe('server status text', () => {
  it('says it is checking before the probe answers', () => {
    expect(serverStatusText(null)).toBe('Server: checking…');
    expect(serverStatusState(null)).toBe('checking');
  });

  it('shows the rounded ping when online', () => {
    expect(serverStatusText({ state: 'online', pingMs: 12.6 })).toBe('Server connected · 13 ms');
    expect(serverStatusState({ state: 'online', pingMs: 12.6 })).toBe('online');
  });

  it('says online play is unavailable when offline, whatever the reason', () => {
    expect(serverStatusText({ state: 'offline', reason: 'timed out' })).toBe('Server not running: online play unavailable');
    expect(serverStatusState({ state: 'offline', reason: 'x' })).toBe('offline');
  });
});
