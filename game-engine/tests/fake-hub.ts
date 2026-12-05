// A stand-in for a @microsoft/signalr connection (Node has no game server): records what is asked of it and answers
// as told. Shared by the HubConnection and server-probe tests; not a test file itself.
import type { RawHub } from '../src/multiplayer/hub-connection';

/** How `start` behaves: connect, refuse, or never answer. */
export type StartMode = 'ok' | 'reject' | 'hang';

export class FakeHub {
  public startMode: StartMode = 'ok';
  public stopRejects = false;
  public invokeRejects = false;
  /** What `invoke` answers with. */
  public reply: unknown = null;
  public started = 0;
  public stopped = 0;
  /** True once a stop has finished; SignalR's stop finishes after the socket closed, a moment after it was called. */
  public stopFinished = false;
  public readonly invoked: unknown[][] = [];

  public start(): Promise<void> {
    this.started++;
    if (this.startMode === 'reject') return Promise.reject(new Error('Failed to complete negotiation with the server'));
    if (this.startMode === 'hang') return new Promise(() => {});
    return Promise.resolve();
  }

  public stop(): Promise<void> {
    this.stopped++;
    // Like @microsoft/signalr: stop first waits for a start still in progress, so it never settles while start hangs.
    if (this.startMode === 'hang') return new Promise(() => {});
    if (this.stopRejects) return Promise.reject(new Error('stop failed'));
    return new Promise((resolve) =>
      setTimeout(() => {
        this.stopFinished = true;
        resolve();
      }, 0),
    );
  }

  public invoke(method: string, ...args: unknown[]): Promise<unknown> {
    this.invoked.push([method, ...args]);
    return this.invokeRejects ? Promise.reject(new Error('Method does not exist')) : Promise.resolve(this.reply);
  }

  /** This stand-in as the connection type the service expects. */
  public get raw(): RawHub {
    return this as unknown as RawHub;
  }
}
