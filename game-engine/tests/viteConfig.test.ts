import { describe, expect, it } from 'vitest';
import { hubProxy } from '../vite.config';

describe('hubProxy', () => {
  it('adds no proxy when the game runs without the AppHost', () => {
    expect(hubProxy(undefined)).toBeUndefined();
    expect(hubProxy('')).toBeUndefined();
  });

  it('forwards /hubs, WebSockets included, to the server Aspire names', () => {
    expect(hubProxy('http://localhost:5300')).toEqual({
      '/hubs': { target: 'http://localhost:5300', ws: true, changeOrigin: true },
    });
  });
});
