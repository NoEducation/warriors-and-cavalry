# SignalR Client (Multiplayer Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The game connects to the server's SignalR hub, pings it, and the start menu shows whether the server is
reachable, while everything else stays as it is.

**Architecture:** `@microsoft/signalr` is wrapped in one Effect service, `HubConnection` (`src/multiplayer/`),
the only file that imports the package. A scoped `connect` opens a session whose `invoke` decodes replies with Effect
schemas from `protocol.ts`. `probeServer` connects, pings, measures the round trip and disconnects, with a 3 s
timeout. The launcher runs the probe when the menu shows and writes the result into a status line.

**Tech Stack:** TypeScript (strict), Effect 4 (`effect/Effect`, `effect/Schema`, `effect/Layer`, `effect/Context`),
`@microsoft/signalr` 11, Vitest with `@effect/vitest`, Vite.

**Spec:** `docs/superpowers/specs/2026-12-05-online-multiplayer-design.md` (Phase 1, plus *Game-engine design →
Layers* and *Playing across machines → One origin, no addresses*).

## Global Constraints

- All paths are relative to `game-engine/`; every `npm`/`npx` command runs there. Follow `game-engine/AGENTS.md`.
- New dependency: `@microsoft/signalr` only (approved by the owner on 2026-12-05), as `"@microsoft/signalr": "^11.0.0"`
  in `dependencies`. No other package.
- Only `src/multiplayer/hub-connection.ts` imports `@microsoft/signalr`.
- No `async`, `await`, `Promise` or `.then` in `src/` (enforced): wrap the package's promises with
  `Effect.tryPromise(() => …)`; type the raw connection with `Pick<signalR.HubConnection, …>`, never by writing
  `Promise`.
- Only `src/main.ts` and `src/game/` call `Effect.run*`. Import Effect modules by path (`effect/Effect`).
- The client connects to the **relative** URL `/hubs/game`; no host, port or scheme anywhere in the client.
- Server reply shapes match the C# contracts with camelCase names: `PingRequest { echo: string }`,
  `PongResponse { echo: string, serverTimeUtc: string }` (ISO 8601 text).
- Kebab-case file names, one class per file, explicit member modifiers and return types, doc comment on every public
  member, colours only as `var(--name)` from `src/ui/colors.css`.
- `PROTOCOL_VERSION = 1`. Probe timeout: 3 seconds.
- `src/multiplayer/` may import only `src/sim/` (layer test); `src/ui/` may not import `src/multiplayer/`.
- Gate before the PR: `npm test` and `npm run build`, both green on the committed HEAD.

## Review Focus

1. **No server at all** (plain `npm run dev`, no Vite proxy): the negotiate request gets Vite's page or a 404, so
   `start` rejects. Expected: the menu says the server is not running within 3 s and nothing throws uncaught.
   Pinned by Task 2's `fails with ServerUnreachable when start rejects` and Task 3's `reports offline when the
   server is unreachable`.
2. **A server that never answers** (start hangs): expected offline after 3 s **and the half-open connection stopped**,
   not leaked. Pinned by Task 3's `times out after 3 seconds and stops the connection`.
3. **An older or different server** whose `Ping` reply has another shape: expected offline with a reason, never a
   crash. Pinned by Task 2's `fails with HubCallFailed when the reply does not match the schema` and Task 3's
   `reports offline when the pong does not echo`.
4. **`stop` itself failing** while the scope closes: expected the scope closes cleanly. Pinned by Task 2's
   `closes cleanly when stop rejects`.
5. **The player clicks Start before the probe answers:** expected the game starts as always and the late result
   changes nothing visible. Checked by hand in Task 5, step 4.

---

### Task 1: Dependency, protocol schemas and errors

**Files:**
- Modify: `package.json`, `package-lock.json` (via `npm install`)
- Create: `src/multiplayer/protocol.ts`, `src/multiplayer/hub-errors.ts`
- Test: `tests/protocol.test.ts`

The spec names the errors file `lockstep-errors.ts`; this plan calls it `hub-errors.ts` because Phase 1's errors are
about the connection, not lockstep. Later phases add their errors there too.

**Interfaces:**
- Produces:
  - `protocol.ts`: `export const HUB_PATH = '/hubs/game'`; `export const PROTOCOL_VERSION = 1`;
    `export interface PingRequest { readonly echo: string }`;
    `export const PongResponseSchema` (`Schema.Struct({ echo: Schema.String, serverTimeUtc: Schema.String })`);
    `export type PongResponse = typeof PongResponseSchema.Type`.
  - `hub-errors.ts`: `class ServerUnreachable extends Data.TaggedError('ServerUnreachable')<{ readonly message: string }>`;
    `class HubCallFailed extends Data.TaggedError('HubCallFailed')<{ readonly method: string; readonly message: string }>`;
    `function messageOf(error: unknown): string` (as in `src/game/world-gen-errors.ts`: an `Error`'s message, else
    `String(error)`).

- [ ] **Step 1: Install the package**

Run: `npm install @microsoft/signalr@^11.0.0`
Expected: `package.json` lists `"@microsoft/signalr": "^11.0.0"` under `dependencies`; the lock file is updated. (Its
Node-only dependencies `ws`, `node-fetch`, `eventsource`, … come along but are not bundled for the browser.)

- [ ] **Step 2: Write the failing test** `tests/protocol.test.ts`

```ts
describe('PongResponseSchema', () => {
  it('decodes the JSON the server sends', () => {
    const json = JSON.parse('{"echo":"probe","serverTimeUtc":"2026-12-05T10:00:00+00:00"}');
    expect(Schema.decodeUnknownSync(PongResponseSchema)(json)).toEqual({ echo: 'probe', serverTimeUtc: '2026-12-05T10:00:00+00:00' });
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
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run tests/protocol.test.ts`
Expected: FAIL, cannot resolve `../src/multiplayer/protocol`.

- [ ] **Step 4: Create `protocol.ts` and `hub-errors.ts`** with the interfaces above, each with a header comment
and doc comments. `protocol.ts` imports only `effect/Schema`.

- [ ] **Step 5: Run the test, the layer test and the file-name test**

Run: `npx vitest run tests/protocol.test.ts tests/layers.test.ts tests/file-names.test.ts tests/effect-rules.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/multiplayer/protocol.ts src/multiplayer/hub-errors.ts tests/protocol.test.ts
git commit -m "multiplayer: add @microsoft/signalr, the ping protocol schemas and connection errors"
```

(If `package.json` still holds the owner's unrelated uncommitted `effect` change, stage only the signalr lines with
`git add -p`, or ask the owner first.)

---

### Task 2: The `HubConnection` service

**Files:**
- Create: `src/multiplayer/hub-connection.ts`
- Create: `tests/multiplayer-rules.test.ts`
- Test: `tests/hub-connection.test.ts`
- Modify: `game-engine/AGENTS.md` (Effect section and layer table)

**Interfaces:**
- Consumes: `ServerUnreachable`, `HubCallFailed`, `messageOf` (Task 1).
- Produces, in `hub-connection.ts`:
  ```ts
  /** The part of a SignalR connection the service uses; tests pass a stand-in. */
  export type RawHub = Pick<signalR.HubConnection, 'start' | 'stop' | 'invoke'>;

  /** One open connection to the hub, valid until the scope that opened it closes. */
  export interface HubSession {
    /** Calls hub method `method` with `args` and decodes its reply with `reply`. */
    readonly invoke: <A>(reply: Schema.Codec<A, unknown>, method: string, ...args: readonly unknown[]) => Effect.Effect<A, HubCallFailed>;
  }

  export interface HubConnectionShape {
    /** Opens a connection to the hub at `path` (relative to the page); it is stopped when the scope closes. */
    readonly connect: (path: string) => Effect.Effect<HubSession, ServerUnreachable, Scope.Scope>;
  }

  export class HubConnection extends Context.Service<HubConnection, HubConnectionShape>()('HubConnection') {
    /** Connects with @microsoft/signalr: automatic transport choice, logging off (failures come back as typed errors). */
    public static readonly layer: Layer.Layer<HubConnection>;
    /** The same service over `open`, which makes the raw connection for a path; for tests. */
    public static layerWith(open: (path: string) => RawHub): Layer.Layer<HubConnection>;
  }
  ```
  (`Schema.Codec<A, unknown>` stands for "a schema that decodes unknown input to `A` with no services"; use whatever
  Effect 4 type says exactly that.)

`connect` must be built so an interrupted start still stops the connection: **acquire** = make the raw connection
(`Effect.sync(() => open(path))`) with a release that stops it and ignores a failing stop; **then**
`Effect.tryPromise(() => raw.start())`, mapping a rejection to `ServerUnreachable`. `invoke` =
`Effect.tryPromise(() => raw.invoke(method, ...args))` mapped to `HubCallFailed`, then
`Schema.decodeUnknownEffect(reply)` with a decode error also mapped to `HubCallFailed` (message from the parse error).
`layer` = `layerWith((path) => new signalR.HubConnectionBuilder().withUrl(path).configureLogging(signalR.LogLevel.None).build())`.

- [ ] **Step 1: Write the failing tests** `tests/hub-connection.test.ts`

A test-only `FakeHub` class implements `start`, `stop`, `invoke` returning promises (allowed in `tests/`), with
counters `started`, `stopped`, a `startMode: 'ok' | 'reject' | 'hang'`, a `stopRejects` flag and a `reply` value, and
is cast to `RawHub`. Use `it.effect` from `@effect/vitest` and provide `HubConnection.layerWith(() => fake)`.

```ts
it.effect('connects, invokes and stops the connection when the scope closes', () => …
  // in Effect.scoped: session.invoke(PongResponseSchema, 'Ping', { echo: 'x' }) with fake.reply = { echo: 'x', serverTimeUtc: 't' }
  // expect result toEqual(fake.reply); expect fake.invoked toEqual([['Ping', { echo: 'x' }]])
  // after the scope: expect fake.started toBe(1); expect fake.stopped toBe(1)
it.effect('fails with ServerUnreachable when start rejects', …)          // Effect.flip → _tag 'ServerUnreachable'; stopped 1
it.effect('fails with HubCallFailed when invoke rejects', …)              // _tag 'HubCallFailed', method 'Ping'
it.effect('fails with HubCallFailed when the reply does not match the schema', …)  // fake.reply = { echo: 3 }
it.effect('closes cleanly when stop rejects', …)                         // stopRejects = true; scoped invoke succeeds
it('passes the path it is given to open', …)                             // connect('/hubs/game') → open called with '/hubs/game'
```

`tests/multiplayer-rules.test.ts` (same file walk as `tests/effect-rules.test.ts`):

```ts
it('imports @microsoft/signalr only in src/multiplayer/hub-connection.ts', () => {
  expect(offenders(/from\s*['"]@microsoft\/signalr['"]/, (f) => f === 'multiplayer/hub-connection.ts')).toEqual([]);
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/hub-connection.test.ts tests/multiplayer-rules.test.ts`
Expected: `hub-connection.test.ts` FAILS (cannot resolve `../src/multiplayer/hub-connection`); the rules test passes
already (nothing imports the package yet). That is fine: it guards from now on.

- [ ] **Step 3: Implement `src/multiplayer/hub-connection.ts`** as described under Interfaces.

- [ ] **Step 4: Run the tests and the project rules**

Run: `npx vitest run tests/hub-connection.test.ts tests/multiplayer-rules.test.ts tests/effect-rules.test.ts tests/layers.test.ts tests/file-names.test.ts`
Expected: PASS.

- [ ] **Step 5: Update `game-engine/AGENTS.md`**

- Layer table, `src/multiplayer/` row: "Connecting players: `CommandInbox`, the one entry point for every player's
  commands; `HubConnection`, the SignalR connection to the game server (Effect service); the wire protocol's schemas".
- Effect section, **Where**: replace "Networking (`src/multiplayer/`) is to be built in Effect." with "Networking
  (`src/multiplayer/`) is Effect: `HubConnection` is the only file that imports `@microsoft/signalr` (enforced), and
  every server message is decoded with its schema in `protocol.ts` before the game sees it."

- [ ] **Step 6: Commit**

```bash
git add src/multiplayer/hub-connection.ts tests/hub-connection.test.ts tests/multiplayer-rules.test.ts AGENTS.md
git commit -m "multiplayer: HubConnection, the SignalR connection as a scoped Effect service"
```

---

### Task 3: The server probe

**Files:**
- Create: `src/multiplayer/server-probe.ts`, `tests/fake-hub.ts` (the `FakeHub` moved out of Task 2's test)
- Modify: `tests/hub-connection.test.ts` (imports `FakeHub` from `./fake-hub`)
- Test: `tests/server-probe.test.ts`

**Interfaces:**
- Consumes: `HubConnection`, `HubSession` (Task 2); `HUB_PATH`, `PongResponseSchema`, `PingRequest` (Task 1).
- Produces:
  ```ts
  /** Whether the game server answered: with its round-trip time, or why not. */
  export type ServerStatus =
    | { readonly state: 'online'; readonly pingMs: number }
    | { readonly state: 'offline'; readonly reason: string };

  /** How long the probe waits for the whole connect-and-ping before calling the server offline. */
  export const PROBE_TIMEOUT: Duration.Duration;   // Duration.seconds(3)

  /** Connects to the hub, pings it once, measures the ping's round trip and disconnects. Never fails. */
  export const probeServer: Effect.Effect<ServerStatus, never, HubConnection>;
  ```
  The round trip is the `Ping` invoke only (not the connect), measured with `Effect.timed`, in milliseconds. The pong
  must echo the request's text (`'probe'`); anything else is offline with reason `'unexpected reply'`. Connect and
  call errors become offline with the error's `message`; the timeout becomes offline with reason `'timed out'`. The
  scope (and so the connection) closes in every case.

- [ ] **Step 1: Write the failing tests** `tests/server-probe.test.ts`, reusing the `FakeHub` from Task 2 (move it
  into `tests/fake-hub.ts`, imported by both tests; not a test file itself, as `combat-world.ts` is).

```ts
it.effect('reports online with the ping time and disconnects', …)     // status.state 'online'; pingMs >= 0; fake.stopped 1
it.effect('reports offline when the server is unreachable', …)        // startMode 'reject' → state 'offline'
it.effect('reports offline when the pong does not echo', …)           // reply { echo: 'other', serverTimeUtc: 't' } → reason 'unexpected reply'
it.effect('times out after 3 seconds and stops the connection', …)
  // startMode 'hang'; fork probeServer; TestClock.adjust('3 seconds'); join
  // expect { state: 'offline', reason: 'timed out' }; expect fake.stopped toBe(1)
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/server-probe.test.ts`
Expected: FAIL, cannot resolve `../src/multiplayer/server-probe`.

- [ ] **Step 3: Implement `src/multiplayer/server-probe.ts`** as described under Interfaces (`Effect.scoped` inside
`Effect.timeout(PROBE_TIMEOUT)`, so a timeout interrupts the scope and its release stops the connection).

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/server-probe.test.ts tests/hub-connection.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/multiplayer/server-probe.ts tests/server-probe.test.ts tests/fake-hub.ts tests/hub-connection.test.ts
git commit -m "multiplayer: probe the game server: connect, ping, measure, disconnect"
```

---

### Task 4: Server status in the start menu

**Files:**
- Create: `src/game/server-status-text.ts`
- Test: `tests/server-status-text.test.ts`
- Modify: `src/ui/start-menu.ts`, `src/ui/ui.css`, `src/game/game-launcher.ts`, `src/main.ts`

The spec's Phase 1 has an Online game type saying "Coming soon". This plan shows a **status line** instead and adds
the Online type in Phase 3, when it can start something: a game type that cannot start would need special cases in
`game-type.ts`, `matchPlayers` and the launcher for one phase. Task 5 updates the spec to match.

**Interfaces:**
- Consumes: `ServerStatus`, `probeServer` (Task 3); `HubConnection`, `HubConnectionShape` (Task 2).
- Produces:
  - `server-status-text.ts`: `export type ServerStatusState = 'checking' | 'online' | 'offline'`;
    `export function serverStatusText(status: ServerStatus | null): string` (null = still checking);
    `export function serverStatusState(status: ServerStatus | null): ServerStatusState`.
  - `StartMenu.setServerStatus(text: string, state: 'checking' | 'online' | 'offline'): void`: sets the text of a
    `<div class="server-status" data-state="…">` placed under the Start button; the menu creates it with "Server:
    checking…" and `data-state="checking"`. Safe to call after `hide()` (it then changes a detached element).
  - `GameLauncher` constructor gains a third parameter `hub: HubConnectionShape`; `start()` forks the probe
    (`probeServer` with `HubConnection` provided from `hub`, via `Effect.provideService`) and passes its result to the
    menu.
  - `main.ts` provides `HubConnection.layer` beside `WorldLoader.layer` (`Layer.mergeAll`) and passes the service to
    the launcher.

- [ ] **Step 1: Write the failing test** `tests/server-status-text.test.ts`

```ts
it('says it is checking before the probe answers', () => {
  expect(serverStatusText(null)).toBe('Server: checking…');
  expect(serverStatusState(null)).toBe('checking');
});
it('shows the rounded ping when online', () => {
  expect(serverStatusText({ state: 'online', pingMs: 12.6 })).toBe('Server connected · 13 ms');
  expect(serverStatusState({ state: 'online', pingMs: 12.6 })).toBe('online');
});
it('says online play is unavailable when offline, whatever the reason', () => {
  expect(serverStatusText({ state: 'offline', reason: 'timed out' })).toBe('Server not running: online play unavailable');
  expect(serverStatusState({ state: 'offline', reason: 'x' })).toBe('offline');
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/server-status-text.test.ts`
Expected: FAIL, cannot resolve `../src/game/server-status-text`.

- [ ] **Step 3: Implement `server-status-text.ts`**, then the menu, launcher and `main.ts` changes listed under
Interfaces. The launcher logs an offline reason once with `console.info('Game server offline:', reason)` (so the
reason is findable without a debug view).

- [ ] **Step 4: Style the status line in `src/ui/ui.css`**: `.menu-panel .server-status` small text in
`var(--parchment-dim)`; `[data-state='online']` in `var(--gold)`; `[data-state='offline']` stays dim (no alarm: playing
offline is normal). Only `var(--…)` colours.

- [ ] **Step 5: Run the affected tests and the type check**

Run: `npx vitest run tests/server-status-text.test.ts tests/layers.test.ts tests/effect-rules.test.ts` then `npx tsc --noEmit`
Expected: PASS, no type errors.

- [ ] **Step 6: Commit**

```bash
git add src/game/server-status-text.ts tests/server-status-text.test.ts src/ui/start-menu.ts src/ui/ui.css src/game/game-launcher.ts src/main.ts
git commit -m "ui: the start menu shows whether the game server is reachable, with its ping"
```

---

### Task 5: Verify in the browser, update the spec, run the gate

**Files:**
- Modify: `docs/superpowers/specs/2026-12-05-online-multiplayer-design.md` (Phase 1 section)

- [ ] **Step 1: Without the server.** Run `npm run dev`, open http://localhost:5180.
Expected: within 3 s the menu reads "Server not running: online play unavailable"; the console shows the
`Game server offline:` line and no uncaught error; Raiders and Computer start and play as before.

- [ ] **Step 2: With the server.** Stop the dev server. Start Docker, then from `backend-server/`:
`dotnet run --project src/WarriorsAndCavalry.AppHost`. Open http://localhost:5180.
Expected: "Server connected · N ms" with a small N; the Aspire dashboard's `server` traces show a `/hubs/game`
negotiate and a WebSocket connection that closes right after.

- [ ] **Step 3: Server stopped while the menu loads.** Stop `server` in the Aspire dashboard, reload the page.
Expected: "Server not running…" within 3 s.

- [ ] **Step 4: Start before the probe answers** (Review Focus 5). With the server stopped, reload and click Start
game at once. Expected: the game starts normally; nothing appears or breaks when the probe gives up.

- [ ] **Step 5: Update the spec's Phase 1 section** to what was built: a status line instead of the Online choice
(added in Phase 3), the errors file named `hub-errors.ts`, and **Done when** reading "under the AppHost the menu shows
the server connected with its ping; without the server it shows 'Server not running' and nothing else changes".

- [ ] **Step 6: Commit and run the gate**

```bash
git add ../docs/superpowers/specs/2026-12-05-online-multiplayer-design.md
git commit -m "docs: phase 1 of online multiplayer as built"
npm test
npm run build
```

Expected: both green on the committed HEAD. Then write the PR with the `pr-description` skill, with screenshots of
the menu in both states.
