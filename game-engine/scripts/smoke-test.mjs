// Smoke test of a running stack, through nginx as a player reaches it:
//   node game-engine/scripts/smoke-test.mjs <baseUrl> [--hold-match]
// 1. GET / serves the game. 2. A WebSocket hub connection says Hello and lists lobbies. 3. /ops/status is not reachable
// through nginx. With --hold-match it then starts a match between two connections, prints MATCH_RUNNING and keeps the
// connections open until killed (the deploy rehearsal uses it to keep the server busy). Exits 0 when every check
// passes, 1 with a message otherwise.
import { readFileSync } from 'node:fs';
import { HttpTransportType, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';

const [baseUrl, flag] = process.argv.slice(2);
if (!baseUrl) fail('usage: smoke-test.mjs <baseUrl> [--hold-match]');
const holdMatch = flag === '--hold-match';
const protocol = readFileSync(new URL('../src/multiplayer/protocol.ts', import.meta.url), 'utf8');
const protocolVersion = Number(/export const PROTOCOL_VERSION = (\d+);/.exec(protocol)?.[1]);
if (!protocolVersion) fail('PROTOCOL_VERSION not found in src/multiplayer/protocol.ts');

function fail(message) {
  console.error(`smoke: FAIL ${message}`);
  process.exit(1);
}

function pass(message) {
  console.log(`smoke: ok   ${message}`);
}

async function connect(name) {
  const hub = new HubConnectionBuilder()
    .withUrl(new URL('/hubs/game', baseUrl).href, { transport: HttpTransportType.WebSockets, skipNegotiation: false })
    .configureLogging(LogLevel.None)
    .build();
  await hub.start();
  await call(hub, 'Hello', { protocolVersion, buildId: 'smoke', displayName: name });
  return hub;
}

async function call(hub, method, ...args) {
  const result = await hub.invoke(method, ...args);
  if (!result?.ok) throw new Error(`${method} refused: ${result?.error ?? JSON.stringify(result)}`);
  return result.value;
}

try {
  const page = await fetch(baseUrl);
  const html = await page.text();
  if (page.status !== 200 || !html.includes('<div') || !html.includes('type="module"')) fail(`GET / answered ${page.status}`);
  pass('GET / serves the game');

  const first = await connect('Smoke');
  await call(first, 'ListLobbies');
  pass('WebSocket hub: Hello and ListLobbies');

  const ops = await (await fetch(new URL('/ops/status', baseUrl))).text();
  if (ops.includes('runningMatches')) fail('/ops/status is reachable through nginx');
  pass('/ops/status is not reachable through nginx');

  if (!holdMatch) {
    await first.stop();
    process.exit(0);
  }

  const second = await connect('Smoke 2');
  const started = (hub) => new Promise((resolve) => hub.on('MatchStarting', (start) => resolve(start.matchId)));
  const firstStart = started(first);
  const secondStart = started(second);
  const lobby = await call(first, 'CreateLobby', { name: 'smoke', seed: 4711 });
  await call(second, 'JoinLobby', { lobbyId: lobby.lobbyId });
  await call(first, 'StartMatch');
  const matchId = await firstStart;
  await secondStart;
  await call(first, 'MatchReady', { matchId });
  await call(second, 'MatchReady', { matchId });
  console.log('MATCH_RUNNING');
  await new Promise(() => {});
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
