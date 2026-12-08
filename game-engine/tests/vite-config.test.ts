import { describe, expect, it } from 'vitest';
import { devAidsEnabled, hubProxy, resolveBuildId } from '../vite.config';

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

describe('devAidsEnabled', () => {
  it('turns the dev aids on for the dev server', () => {
    expect(devAidsEnabled('serve', undefined)).toBe(true);
  });

  it('leaves them off in a build unless DEV_AIDS is exactly true', () => {
    expect(devAidsEnabled('build', undefined)).toBe(false);
    expect(devAidsEnabled('build', 'true')).toBe(true);
    expect(devAidsEnabled('build', 'false')).toBe(false);
    expect(devAidsEnabled('build', 'yes')).toBe(false);
  });
});
