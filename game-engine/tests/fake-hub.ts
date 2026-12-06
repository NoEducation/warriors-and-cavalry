// A stand-in for a @microsoft/signalr connection (Node has no game server): records what is asked of it and answers
// as told. Shared by the HubConnection and server-probe tests; not a test file itself.
import type { RawHub } from '../src/multiplayer/hub-connection';

/** How `start` behaves: connect, refuse, or never answer. */
export type StartMode = 'ok' | 'reject' | 'hang';

export class FakeHub {
  public startMode: StartMode = 'ok';
  public stopRejects = false;
  public invokeRejects = false;
  /** What `invoke` answers with: the hub method's value, sent inside a hub result unless `envelope` is off. */
  public reply: unknown = null;
  /** Off: `invoke` answers `reply`/`replies` exactly as given, for tests of the hub result itself. */
  public envelope = true;
  public started = 0;
  public stopped = 0;
  /** True once a stop has finished; SignalR's stop finishes after the socket closed, a moment after it was called. */
  public stopFinished = false;
  public readonly invoked: unknown[][] = [];
  /** The handlers registered with `on`, by method. */
  public readonly handlers = new Map<string, Set<(message: unknown) => void>>();
  private readonly closeHandlers: ((error?: Error) => void)[] = [];
  /** What `invoke` answers per method, overriding `reply`. */
  public readonly replies = new Map<string, unknown>();
  /** Methods the hub refuses: `invoke` answers `{ ok: false, error: <code> }`. */
  public readonly refusals = new Map<string, string>();
  /** Methods whose `invoke` rejects with the given text, as a `ProtocolMismatch` or a lost connection does. */
  public readonly rejections = new Map<string, string>();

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
    const rejection = this.rejections.get(method);
    if (rejection !== undefined) return Promise.reject(new Error(rejection));
    if (this.invokeRejects) return Promise.reject(new Error('Method does not exist'));
    const refusal = this.refusals.get(method);
    if (refusal !== undefined) return Promise.resolve({ ok: false, error: refusal });
    const reply = this.replies.has(method) ? this.replies.get(method) : this.reply;
    return Promise.resolve(this.envelope ? { ok: true, value: reply } : reply);
  }

  public on(method: string, handler: (message: unknown) => void): void {
    const set = this.handlers.get(method) ?? new Set();
    set.add(handler);
    this.handlers.set(method, set);
  }

  public off(method: string, handler: (message: unknown) => void): void {
    this.handlers.get(method)?.delete(handler);
  }

  public onclose(handler: (error?: Error) => void): void {
    this.closeHandlers.push(handler);
  }

  /** Delivers `message` to every handler of `method`, as the server sending it. */
  public emit(method: string, message: unknown): void {
    for (const handler of [...(this.handlers.get(method) ?? [])]) handler(message);
  }

  /** Closes the connection from the server's side, with `error` as why. */
  public close(error?: Error): void {
    for (const handler of this.closeHandlers) handler(error);
  }

  /** How many handlers listen to `method` now. */
  public listeners(method: string): number {
    return this.handlers.get(method)?.size ?? 0;
  }

  /** This stand-in as the connection type the service expects. */
  public get raw(): RawHub {
    return this as unknown as RawHub;
  }
}
