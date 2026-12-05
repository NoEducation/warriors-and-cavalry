// Checks whether the game server is there: connects to the hub, pings it once, measures the round trip, disconnects.
import * as Duration from 'effect/Duration';
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import { HubConnection } from './hub-connection';
import { HUB_PATH, type PingRequest, PongResponseSchema } from './protocol';

/** Whether the game server answered: with its round-trip time, or why not. */
export type ServerStatus =
  | { readonly state: 'online'; readonly pingMs: number }
  | { readonly state: 'offline'; readonly reason: string };

/** How long the probe waits for the whole connect-and-ping before calling the server offline. */
export const PROBE_TIMEOUT: Duration.Duration = Duration.seconds(3);

/** The text the probe's ping carries and expects back. */
const PROBE_ECHO = 'probe';

/** Connects, pings once and disconnects (when the scope closes); the ping's round trip in milliseconds. */
const pingOnce = Effect.scoped(
  Effect.gen(function* () {
    const hub = yield* HubConnection;
    const session = yield* hub.connect(HUB_PATH);
    const request: PingRequest = { echo: PROBE_ECHO };
    const [took, pong] = yield* Effect.timed(session.invoke(PongResponseSchema, 'Ping', request));
    return { took: Duration.toMillis(took), echoed: pong.echo === PROBE_ECHO };
  }),
);

/** Connects to the hub, pings it once, measures the ping's round trip and disconnects. Never fails. */
export const probeServer: Effect.Effect<ServerStatus, never, HubConnection> = pingOnce.pipe(
  Effect.timeoutOption(PROBE_TIMEOUT),
  Effect.map(
    Option.match({
      onNone: (): ServerStatus => ({ state: 'offline', reason: 'timed out' }),
      onSome: ({ took, echoed }): ServerStatus =>
        echoed ? { state: 'online', pingMs: took } : { state: 'offline', reason: 'unexpected reply' },
    }),
  ),
  Effect.catch((error) => Effect.succeed<ServerStatus>({ state: 'offline', reason: error.message })),
);
