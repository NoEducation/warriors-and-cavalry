// Why talking to the game server can fail: the connection could not be opened or was lost, a call to the hub
// failed, or a message did not have the protocol's shape.
import * as Data from 'effect/Data';

/** The hub could not be reached (no server, no proxy, a refused or broken connection); `message` says why. */
export class ServerUnreachable extends Data.TaggedError('ServerUnreachable')<{ readonly message: string }> {}

/** Calling hub method `method` failed, or its reply did not have the expected shape; `message` says why. */
export class HubCallFailed extends Data.TaggedError('HubCallFailed')<{ readonly method: string; readonly message: string }> {}

/** The text of whatever a failed step threw or rejected with. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** A message from the server did not have the protocol's shape; `message` says which and why. */
export class ProtocolBroken extends Data.TaggedError('ProtocolBroken')<{ readonly message: string }> {}

/** The connection closed while waiting for the server; `message` says why. */
export class ConnectionLost extends Data.TaggedError('ConnectionLost')<{ readonly message: string }> {}
