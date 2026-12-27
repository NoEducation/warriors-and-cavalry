import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Schema from 'effect/Schema';
import { describe, expect, it } from 'vitest';
import { LobbyClosedNoticeSchema, LobbyListSchema, LobbyViewSchema } from '../src/multiplayer/lobby-protocol';
import {
  DesyncNoticeSchema,
  HUB_PATH,
  HubResultSchema,
  MatchAbortedNoticeSchema,
  MatchStartSchema,
  PlayerLeftNoticeSchema,
  PongResponseSchema,
  PROTOCOL_VERSION,
  TurnClosedSchema,
} from '../src/multiplayer/protocol';

/** The JSON the server's records serialise to, written by its Contracts tests (docs/multiplayer-protocol.md). */
function fixture(name: string): unknown {
  return JSON.parse(readFileSync(join(__dirname, '..', '..', 'docs', 'multiplayer-protocol', 'fixtures', name), 'utf8'));
}

const MATCH_ID = '6f1c2a52-8a43-4c2e-9d0e-3b5f1e7a9c01';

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

describe('HubResultSchema, against the server fixtures', () => {
  it('decodes a reply with a value', () => {
    expect(Schema.decodeUnknownSync(HubResultSchema)(fixture('hub-result-value.json'))).toEqual({
      ok: true,
      value: { playerId: 'a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d' },
    });
  });

  it('decodes a reply without a value', () => {
    const result = Schema.decodeUnknownSync(HubResultSchema)(fixture('hub-result-empty.json'));
    expect(result).toEqual({ ok: true });
    expect(result.value).toBeUndefined();
  });

  it('decodes a refusal', () => {
    expect(Schema.decodeUnknownSync(HubResultSchema)(fixture('hub-result-refused.json'))).toEqual({
      ok: false,
      error: 'LobbyFull',
    });
  });

  it.each([42, null, {}, { ok: 'yes' }, { ok: false, error: 3 }])('rejects %j', (value) => {
    expect(() => Schema.decodeUnknownSync(HubResultSchema)(value)).toThrow();
  });
});

describe('server message schemas, against the server fixtures', () => {
  it('decodes MatchStarting', () => {
    expect(Schema.decodeUnknownSync(MatchStartSchema)(fixture('match-starting.json'))).toEqual({
      matchId: MATCH_ID,
      seed: 4011723452,
      players: [
        { slot: 0, displayName: 'Tab A', team: 1 },
        { slot: 3, displayName: 'Tab B', team: 2 },
      ],
      computers: [{ slot: 1, level: 'hard', team: 2 }],
      yourSlot: 3,
      ticksPerTurn: 2,
      inputDelayTurns: 2,
      checksumEveryTurns: 10,
    });
  });

  it('decodes TurnClosed with commands, as commands of the game', () => {
    expect(Schema.decodeUnknownSync(TurnClosedSchema)(fixture('turn-closed.json'))).toEqual({
      matchId: MATCH_ID,
      number: 7,
      commands: [
        { slot: 0, command: { type: 'placeBuilding', kind: 3, tx: 10, ty: 12 } },
        { slot: 1, command: { type: 'orderMove', unitIds: [4, 5], tx: 20, ty: 21 } },
      ],
    });
  });

  it('decodes an empty TurnClosed', () => {
    expect(Schema.decodeUnknownSync(TurnClosedSchema)(fixture('turn-closed-empty.json'))).toEqual({
      matchId: MATCH_ID,
      number: 8,
      commands: [],
    });
  });

  it('decodes Desynced, PlayerLeft and MatchAborted', () => {
    expect(Schema.decodeUnknownSync(DesyncNoticeSchema)(fixture('desynced.json'))).toEqual({
      matchId: MATCH_ID,
      tick: 40,
      checksums: [
        { slot: 0, checksum: 3000000000 },
        { slot: 1, checksum: 17 },
      ],
    });
    expect(Schema.decodeUnknownSync(PlayerLeftNoticeSchema)(fixture('player-left.json'))).toEqual({
      matchId: MATCH_ID,
      slot: 1,
      reason: 'disconnected',
      over: false,
    });
    expect(Schema.decodeUnknownSync(MatchAbortedNoticeSchema)(fixture('match-aborted.json'))).toEqual({
      matchId: MATCH_ID,
      reason: 'ReadyTimeout',
    });
  });

  it('decodes a turn carrying a command the game does not know: the turn goes on, the command is checked alone', () => {
    const turn = { matchId: MATCH_ID, number: 1, commands: [{ slot: 0, command: { type: 'teleport' } }] };
    expect(Schema.decodeUnknownSync(TurnClosedSchema)(turn).commands).toEqual([{ slot: 0, command: { type: 'teleport' } }]);
  });

  it('refuses a turn whose command entry has no slot', () => {
    const turn = { matchId: MATCH_ID, number: 1, commands: [{ command: { type: 'demolish', objectId: 1 } }] };
    expect(() => Schema.decodeUnknownSync(TurnClosedSchema)(turn)).toThrow();
  });

  it('refuses a seed outside 32 bits', () => {
    const start = { ...(fixture('match-starting.json') as object), seed: 2 ** 32 };
    expect(() => Schema.decodeUnknownSync(MatchStartSchema)(start)).toThrow();
  });
});

describe('protocol constants', () => {
  it('uses the relative hub path and protocol version 4', () => {
    expect(HUB_PATH).toBe('/hubs/game');
    expect(PROTOCOL_VERSION).toBe(4);
  });
});

describe('lobby message schemas, against the server fixtures', () => {
  const LOBBY_ID = '0b7d4c1e-2f3a-4e5b-8c6d-7e8f9a0b1c2d';

  it('decodes LobbiesChanged', () => {
    const lobbies = Schema.decodeUnknownSync(LobbyListSchema)(fixture('lobbies-changed.json'));
    expect(lobbies[0]).toEqual({
      lobbyId: LOBBY_ID,
      name: "Tab A's game",
      hostName: 'Tab A',
      hostBuildId: '3f2a9c1',
      players: 1,
      capacity: 4,
    });
    expect(lobbies.map((lobby) => lobby.hostBuildId)).toEqual(['3f2a9c1', 'dev']);
  });

  it('decodes LobbyUpdated', () => {
    const lobby = Schema.decodeUnknownSync(LobbyViewSchema)(fixture('lobby-updated.json'));
    expect(lobby).toMatchObject({ lobbyId: LOBBY_ID, revision: 6, seed: 4011723452, capacity: 4, hostBuildId: '3f2a9c1' });
    expect(lobby.members.map((member) => [member.displayName, member.row, member.slot, member.team])).toEqual([
      ['Tab A', 0, 0, 1],
      ['Tab B', 1, 3, 2],
    ]);
    expect(lobby.computers).toEqual([{ row: 2, slot: 1, team: 2, level: 'hard' }]);
    expect(lobby.hostPlayerId).toBe(lobby.members[0].playerId);
  });

  it('decodes LobbyClosed', () => {
    expect(Schema.decodeUnknownSync(LobbyClosedNoticeSchema)(fixture('lobby-closed.json'))).toEqual({
      lobbyId: LOBBY_ID,
      reason: 'hostLeft',
    });
  });
});
