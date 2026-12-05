import { describe, expect, it } from '@effect/vitest';
import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import * as TestClock from 'effect/testing/TestClock';
import { HubConnection } from '../src/multiplayer/hub-connection';
import { probeServer, type ServerStatus } from '../src/multiplayer/server-probe';
import { FakeHub } from './fake-hub';

/** Runs the probe against `fake`. */
function probeWith(fake: FakeHub): Effect.Effect<ServerStatus> {
  return probeServer.pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
}

describe('probeServer', () => {
  it.effect('reports online with the ping time and disconnects', () => {
    const fake = new FakeHub();
    fake.reply = { echo: 'probe', serverTimeUtc: '2026-12-05T10:00:00+00:00' };
    return Effect.gen(function* () {
      const status = yield* probeWith(fake);
      expect(status.state).toBe('online');
      if (status.state === 'online') expect(status.pingMs).toBeGreaterThanOrEqual(0);
      expect(fake.invoked).toEqual([['Ping', { echo: 'probe' }]]);
      expect(fake.stopped).toBe(1);
    });
  });

  it.effect('reports offline when the server is unreachable', () => {
    const fake = new FakeHub();
    fake.startMode = 'reject';
    return Effect.gen(function* () {
      const status = yield* probeWith(fake);
      expect(status.state).toBe('offline');
      expect(fake.stopped).toBe(1);
    });
  });

  it.effect('reports offline when the pong does not echo', () => {
    const fake = new FakeHub();
    fake.reply = { echo: 'other', serverTimeUtc: 't' };
    return Effect.gen(function* () {
      expect(yield* probeWith(fake)).toEqual({ state: 'offline', reason: 'unexpected reply' });
    });
  });

  it.effect('times out after 3 seconds and stops the connection', () => {
    const fake = new FakeHub();
    fake.startMode = 'hang';
    return Effect.gen(function* () {
      const fiber = yield* Effect.forkChild(probeWith(fake));
      yield* TestClock.adjust('3 seconds');
      expect(yield* Fiber.join(fiber)).toEqual({ state: 'offline', reason: 'timed out' });
      expect(fake.stopped).toBe(1);
    });
  });
});
