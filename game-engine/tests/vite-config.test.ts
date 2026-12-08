import { describe, expect, it } from 'vitest';
import { hubProxy, resolveBuildId } from '../vite.config';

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

describe('resolveBuildId', () => {
  it('uses the BUILD_ID CI sets, without asking git', () => {
    expect(resolveBuildId('a1b2c3d', () => { throw new Error('git asked'); })).toBe('a1b2c3d');
  });

  it('falls back to git when BUILD_ID is missing or blank', () => {
    expect(resolveBuildId(undefined, () => 'f00ba12')).toBe('f00ba12');
    expect(resolveBuildId('', () => 'f00ba12')).toBe('f00ba12');
    expect(resolveBuildId('   ', () => 'f00ba12')).toBe('f00ba12');
  });
});
