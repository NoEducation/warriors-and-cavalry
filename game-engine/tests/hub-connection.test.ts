import { describe, expect, it } from '@effect/vitest';
import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import { HubConnection } from '../src/multiplayer/hub-connection';
import { NoReplySchema, PongResponseSchema } from '../src/multiplayer/protocol';
import { FakeHub } from './fake-hub';

const pong = { echo: 'x', serverTimeUtc: '2026-12-05T10:00:00+00:00' };

/** Opens a session in its own scope and pings once. */
const pingOnce = Effect.scoped(
  Effect.gen(function* () {
    const hub = yield* HubConnection;
    const session = yield* hub.connect('/hubs/game');
    return yield* session.invoke(PongResponseSchema, 'Ping', { echo: 'x' });
  }),
);

describe('HubConnection', () => {
  it.effect('connects, invokes and stops the connection when the scope closes', () => {
    const fake = new FakeHub();
    fake.reply = pong;
    return Effect.gen(function* () {
      expect(yield* pingOnce).toEqual(pong);
      expect(fake.invoked).toEqual([['Ping', { echo: 'x' }]]);
      expect([fake.started, fake.stopped]).toEqual([1, 1]);
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('waits for a started connection to finish stopping before the scope closes', () => {
    const fake = new FakeHub();
    fake.reply = pong;
    return Effect.gen(function* () {
      yield* pingOnce;
      expect(fake.stopFinished).toBe(true);
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('fails with ServerUnreachable when start rejects', () => {
    const fake = new FakeHub();
    fake.startMode = 'reject';
    return Effect.gen(function* () {
      const error = yield* Effect.flip(pingOnce);
      expect(error._tag).toBe('ServerUnreachable');
      expect(error.message).toContain('negotiation');
      expect(fake.stopped).toBe(1);
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('fails with HubCallFailed when invoke rejects', () => {
    const fake = new FakeHub();
    fake.invokeRejects = true;
    return Effect.gen(function* () {
      const error = yield* Effect.flip(pingOnce);
      expect(error).toMatchObject({ _tag: 'HubCallFailed', method: 'Ping' });
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('fails with HubCallFailed when the reply does not match the schema', () => {
    const fake = new FakeHub();
    fake.reply = { echo: 3 };
    return Effect.gen(function* () {
      const error = yield* Effect.flip(pingOnce);
      expect(error).toMatchObject({ _tag: 'HubCallFailed', method: 'Ping' });
      expect(fake.stopped).toBe(1);
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('decodes the value inside the hub result', () => {
    const fake = new FakeHub();
    fake.envelope = false;
    fake.reply = { ok: true, value: pong };
    return Effect.gen(function* () {
      expect(yield* pingOnce).toEqual(pong);
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('succeeds on a hub result without a value', () => {
    const fake = new FakeHub();
    fake.envelope = false;
    fake.reply = { ok: true };
    return Effect.gen(function* () {
      const reply = yield* Effect.scoped(
        Effect.gen(function* () {
          const session = yield* (yield* HubConnection).connect('/hubs/game');
          return yield* session.invoke(NoReplySchema, 'LeaveLobby');
        }),
      );
      expect(reply).toBeUndefined();
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('fails with HubCallFailed carrying the code when the server refuses', () => {
    const fake = new FakeHub();
    fake.envelope = false;
    fake.reply = { ok: false, error: 'LobbyFull' };
    return Effect.gen(function* () {
      const error = yield* Effect.flip(pingOnce);
      expect(error).toMatchObject({ _tag: 'HubCallFailed', method: 'Ping', message: 'LobbyFull' });
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('fails with HubCallFailed carrying the text when the call is rejected', () => {
    const fake = new FakeHub();
    fake.rejections.set('Ping', 'HubException: ProtocolMismatch:3');
    return Effect.gen(function* () {
      const error = yield* Effect.flip(pingOnce);
      expect(error).toMatchObject({ _tag: 'HubCallFailed', method: 'Ping' });
      expect(error.message).toContain('ProtocolMismatch:3');
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('fails with HubCallFailed when the reply is not a hub result', () => {
    const fake = new FakeHub();
    fake.envelope = false;
    fake.reply = pong;
    return Effect.gen(function* () {
      const error = yield* Effect.flip(pingOnce);
      expect(error).toMatchObject({ _tag: 'HubCallFailed', method: 'Ping' });
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('closes cleanly when stop rejects', () => {
    const fake = new FakeHub();
    fake.reply = pong;
    fake.stopRejects = true;
    return Effect.gen(function* () {
      expect(yield* pingOnce).toEqual(pong);
      expect(fake.stopped).toBe(1);
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('passes the path it is given to open', () => {
    const fake = new FakeHub();
    fake.reply = pong;
    const paths: string[] = [];
    return Effect.gen(function* () {
      yield* pingOnce;
      expect(paths).toEqual(['/hubs/game']);
    }).pipe(
      Effect.provide(
        HubConnection.layerWith((path) => {
          paths.push(path);
          return fake.raw;
        }),
      ),
    );
  });
});

describe('HubSession.on and closed', () => {
  it.effect('decodes each message, reports malformed ones, and stops listening when the scope closes', () => {
    const fake = new FakeHub();
    const heard: unknown[] = [];
    const malformed: string[] = [];
    return Effect.gen(function* () {
      yield* Effect.scoped(
        Effect.gen(function* () {
          const session = yield* (yield* HubConnection).connect('/hubs/game');
          yield* session.on('Pong', PongResponseSchema, (message) => heard.push(message), (reason) => malformed.push(reason));
          fake.emit('Pong', pong);
          fake.emit('Pong', { echo: 1 });
          expect(fake.listeners('Pong')).toBe(1);
        }),
      );
      expect(heard).toEqual([pong]);
      expect(malformed).toHaveLength(1);
      expect(malformed[0]).toContain('Pong');
      expect(fake.listeners('Pong')).toBe(0);
    }).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });

  it.effect('closed succeeds with why once the connection closes, also when it closed before', () => {
    const fake = new FakeHub();
    return Effect.scoped(
      Effect.gen(function* () {
        const session = yield* (yield* HubConnection).connect('/hubs/game');
        const waiting = yield* Effect.forkChild(session.closed);
        yield* Effect.yieldNow;
        fake.close(new Error('Server timeout elapsed'));
        expect(yield* Fiber.join(waiting)).toBe('Server timeout elapsed');
        expect(yield* session.closed).toBe('Server timeout elapsed');
      }),
    ).pipe(Effect.provide(HubConnection.layerWith(() => fake.raw)));
  });
});
