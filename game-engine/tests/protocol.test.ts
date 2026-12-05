import * as Schema from 'effect/Schema';
import { describe, expect, it } from 'vitest';
import { HUB_PATH, PongResponseSchema, PROTOCOL_VERSION } from '../src/multiplayer/protocol';

describe('PongResponseSchema', () => {
  it('decodes the JSON the server sends', () => {
    const json: unknown = JSON.parse('{"echo":"probe","serverTimeUtc":"2026-12-05T10:00:00+00:00"}');
    expect(Schema.decodeUnknownSync(PongResponseSchema)(json)).toEqual({
      echo: 'probe',
      serverTimeUtc: '2026-12-05T10:00:00+00:00',
    });
  });

  it.each([{}, { echo: 'probe' }, { echo: 1, serverTimeUtc: 'x' }, null, 'pong'])('rejects %j', (value) => {
    expect(() => Schema.decodeUnknownSync(PongResponseSchema)(value)).toThrow();
  });
});

describe('protocol constants', () => {
  it('uses the relative hub path and protocol version 1', () => {
    expect(HUB_PATH).toBe('/hubs/game');
    expect(PROTOCOL_VERSION).toBe(1);
  });
});
