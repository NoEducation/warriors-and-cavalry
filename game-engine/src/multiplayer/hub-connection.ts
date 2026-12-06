// The connection to the game server's SignalR hub, as an Effect service: the one file that imports @microsoft/signalr.
// A connection lives in a scope: it is stopped when the scope closes, even if it was interrupted while starting.
import * as signalR from '@microsoft/signalr';
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import * as Schema from 'effect/Schema';
import type * as Scope from 'effect/Scope';
import { HubCallFailed, messageOf, ServerUnreachable } from './hub-errors';
import { HubResultSchema } from './protocol';

/** The part of a SignalR connection the service uses; tests pass a stand-in. */
export type RawHub = Pick<signalR.HubConnection, 'start' | 'stop' | 'invoke' | 'on' | 'off' | 'onclose'>;

/** One open connection to the hub, valid until the scope that opened it closes. */
export interface HubSession {
  /**
   * Calls hub method `method` with `args` and decodes the value in its hub result with `reply`. Fails with
   * `HubCallFailed`: its message is the refusal code when the server refuses, or why the call or decoding failed.
   */
  readonly invoke: <A>(reply: Schema.Decoder<A>, method: string, ...args: readonly unknown[]) => Effect.Effect<A, HubCallFailed>;
  /**
   * Hears every `method` message the server sends, for as long as the calling scope lasts: `onMessage` gets each one
   * decoded with `schema`, `onMalformed` says why one did not decode. Both run synchronously, in arrival order.
   */
  readonly on: <A>(
    method: string,
    schema: Schema.Decoder<A>,
    onMessage: (message: A) => void,
    onMalformed: (reason: string) => void,
  ) => Effect.Effect<void, never, Scope.Scope>;
  /** Succeeds, with why, once the connection has closed (the server went away, or the scope closed it). */
  readonly closed: Effect.Effect<string>;
}

/** The hub connection service. */
export interface HubConnectionShape {
  /** Opens a connection to the hub at `path` (relative to the page); it is stopped when the scope closes. */
  readonly connect: (path: string) => Effect.Effect<HubSession, ServerUnreachable, Scope.Scope>;
}

/** Decodes `value` with `schema`; a value that does not decode fails `method`'s call with why. */
function decodeOrFail<A>(schema: Schema.Decoder<A>, value: unknown, method: string): Effect.Effect<A, HubCallFailed> {
  return Schema.decodeUnknownEffect(schema)(value).pipe(
    Effect.mapError((error) => new HubCallFailed({ method, message: messageOf(error) })),
  );
}

/** The session over `raw`, an already started connection. */
function sessionOf(raw: RawHub): HubSession {
  let closedReason: string | null = null;
  const closeWaiters = new Set<(reason: string) => void>();
  raw.onclose((error) => {
    closedReason = error ? messageOf(error) : 'closed';
    for (const waiter of closeWaiters) waiter(closedReason);
    closeWaiters.clear();
  });
  return {
    invoke: (reply, method, ...args) =>
      Effect.tryPromise({
        try: () => raw.invoke(method, ...args),
        catch: (error) => new HubCallFailed({ method, message: messageOf(error) }),
      }).pipe(
        Effect.flatMap((answer) => decodeOrFail(HubResultSchema, answer, method)),
        Effect.flatMap((result) =>
          result.ok
            ? decodeOrFail(reply, result.value, method)
            : Effect.fail(new HubCallFailed({ method, message: result.error ?? 'Refused' })),
        ),
      ),
    on: (method, schema, onMessage, onMalformed) => {
      const handler = (message: unknown): void => {
        const decoded = Schema.decodeUnknownResult(schema)(message);
        if (Result.isSuccess(decoded)) onMessage(decoded.success);
        else onMalformed(`${method}: ${decoded.failure.message}`);
      };
      return Effect.asVoid(
        Effect.acquireRelease(
          Effect.sync(() => raw.on(method, handler)),
          () => Effect.sync(() => raw.off(method, handler)),
        ),
      );
    },
    closed: Effect.callback<string>((resume) => {
      if (closedReason !== null) return resume(Effect.succeed(closedReason));
      const waiter = (reason: string): void => resume(Effect.succeed(reason));
      closeWaiters.add(waiter);
      return Effect.sync(() => closeWaiters.delete(waiter));
    }),
  };
}

/** The service over `open`, which makes the raw connection for a path. */
function make(open: (path: string) => RawHub): Effect.Effect<HubConnectionShape> {
  return Effect.gen(function* () {
    return {
      connect: (path) =>
        Effect.gen(function* () {
          // Made first and released whatever happens next, so a start that is interrupted is still stopped. Once start
          // has settled, closing the scope waits for the stop (the socket is closed when the scope is). While a start
          // is still in progress it cannot: SignalR's stop waits for that start, which can hang (a proxy whose server
          // is down never answers). Then the stop runs in a detached fiber, started at once so stop is called now.
          let settled = false;
          const raw = yield* Effect.acquireRelease(Effect.sync(() => open(path)), (hub) => {
            const stop = Effect.ignore(Effect.tryPromise(() => hub.stop()));
            return settled ? stop : Effect.asVoid(Effect.forkDetach(stop, { startImmediately: true }));
          });
          yield* Effect.tryPromise({
            try: () => raw.start(),
            catch: (error) => new ServerUnreachable({ message: messageOf(error) }),
          }).pipe(
            // Succeeded or failed, not interrupted: an interrupted start is still in progress inside SignalR.
            Effect.tap(() => Effect.sync(() => (settled = true))),
            Effect.tapError(() => Effect.sync(() => (settled = true))),
          );
          return sessionOf(raw);
        }),
    };
  });
}

/** Builds a real SignalR connection to `path`; failures come back as typed errors, so its own logging is off. */
function openSignalR(path: string): RawHub {
  return new signalR.HubConnectionBuilder().withUrl(path).configureLogging(signalR.LogLevel.None).build();
}

export class HubConnection extends Context.Service<HubConnection, HubConnectionShape>()('HubConnection') {
  /** Connects with @microsoft/signalr (automatic transport choice). Provide in `src/main.ts`. */
  public static readonly layer: Layer.Layer<HubConnection> = Layer.effect(HubConnection, make(openSignalR));

  /** The same service over `open`, which makes the raw connection for a path; for tests. */
  public static layerWith(open: (path: string) => RawHub): Layer.Layer<HubConnection> {
    return Layer.effect(HubConnection, make(open));
  }
}
