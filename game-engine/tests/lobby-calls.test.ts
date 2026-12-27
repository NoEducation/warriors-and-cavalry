import { describe, expect, it } from '@effect/vitest';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import type * as Scope from 'effect/Scope';
import { HubConnection } from '../src/multiplayer/hub-connection';
import type { HubCallFailed, ServerUnreachable } from '../src/multiplayer/hub-errors';
import type { LobbyEvents } from '../src/multiplayer/lobby-calls';
import { MatchLink, type OnlineSession } from '../src/multiplayer/match-link';
import { FakeHub } from './fake-hub';

const view = {
  lobbyId: 'l-1',
  revision: 2,
  name: "Ann's game",
  seed: 4711,
  hostPlayerId: 'p-1',
  hostBuildId: 'dev',
  capacity: 2,
  members: [{ playerId: 'p-1', displayName: 'Ann', row: 0, slot: 0, team: 1 }],
  computers: [{ row: 1, slot: 3, team: 2, level: 'hard' }],
};
const summary = { lobbyId: 'l-1', name: "Ann's game", hostName: 'Ann', hostBuildId: 'dev', players: 1, capacity: 2 };
const start = {
  matchId: 'm-1',
  seed: 4711,
  players: [{ slot: 0, displayName: 'Ann', team: 1 }],
  computers: [],
  yourSlot: 0,
  ticksPerTurn: 2,
  inputDelayTurns: 2,
  checksumEveryTurns: 10,
};

function linkOver(fake: FakeHub): Layer.Layer<MatchLink> {
  fake.replies.set('Hello', { playerId: 'p-1' });
  return MatchLink.layer.pipe(Layer.provide(HubConnection.layerWith(() => fake.raw)));
}

function withSession<A, E>(
  use: (session: OnlineSession) => Effect.Effect<A, E, Scope.Scope>,
): Effect.Effect<A, E | ServerUnreachable | HubCallFailed, MatchLink> {
  return Effect.scoped(
    Effect.gen(function* () {
      const link = yield* MatchLink;
      return yield* use(yield* link.open('Ann'));
    }),
  );
}

/** Events that record what they hear as `kind: value` lines. */
function recorder(heard: string[]): LobbyEvents {
  return {
    onList: (lobbies) => heard.push(`list: ${lobbies.length}`),
    onUpdate: (lobby) => heard.push(`update: ${lobby.members.length}`),
    onClosed: (notice) => heard.push(`closed: ${notice.reason}`),
    onStart: (match) => heard.push(`start: ${match.matchId}`),
    onMalformed: () => heard.push('malformed'),
    onLost: (reason) => heard.push(`lost: ${reason}`),
  };
}

describe('LobbyCalls', () => {
  it.effect('calls the lobby methods and decodes their answers', () => {
    const fake = new FakeHub();
    fake.replies.set('ListLobbies', [summary]);
    fake.replies.set('CreateLobby', view);
    fake.replies.set('JoinLobby', view);
    return Effect.gen(function* () {
      const [listed, created, joined] = yield* withSession((session) =>
        Effect.gen(function* () {
          const listed = yield* session.lobby.list();
          const created = yield* session.lobby.create('', 4711);
          const joined = yield* session.lobby.join('l-1');
          yield* session.lobby.leave();
          yield* session.lobby.moveSeat(1, 3);
          yield* session.lobby.setTeam(1, 2);
          yield* session.lobby.setComputer(2, 'hard');
          yield* session.lobby.setComputer(2, null);
          yield* session.lobby.setMap(77, 3);
          yield* session.lobby.start();
          return [listed, created, joined] as const;
        }),
      );
      expect(listed).toEqual([summary]);
      expect(created).toEqual(view);
      expect(joined).toEqual(view);
      expect(fake.invoked.slice(1)).toEqual([
        ['ListLobbies'],
        ['CreateLobby', { name: '', seed: 4711 }],
        ['JoinLobby', { lobbyId: 'l-1' }],
        ['LeaveLobby'],
        ['MoveSeat', { row: 1, slot: 3 }],
        ['SetTeam', { row: 1, team: 2 }],
        ['SetComputer', { row: 2, level: 'hard' }],
        ['SetComputer', { row: 2, level: null }],
        ['SetLobbyMap', { seed: 77, capacity: 3 }],
        ['StartMatch'],
      ]);
    }).pipe(Effect.provide(linkOver(fake)));
  });

  it.effect('a refusal fails the call with its code in the message', () => {
    const fake = new FakeHub();
    fake.refusals.set('JoinLobby', 'LobbyFull');
    return Effect.gen(function* () {
      const error = yield* Effect.flip(withSession((session) => session.lobby.join('l-1')));
      expect(error).toMatchObject({ _tag: 'HubCallFailed', method: 'JoinLobby' });
      expect(error.message).toContain('LobbyFull');
    }).pipe(Effect.provide(linkOver(fake)));
  });

  it.effect('watch hands over every lobby message and the connection closing, until the scope closes', () => {
    const fake = new FakeHub();
    const heard: string[] = [];
    return Effect.gen(function* () {
      yield* withSession((session) =>
        Effect.gen(function* () {
          yield* session.lobby.watch(recorder(heard));
          yield* Effect.yieldNow;
          fake.emit('LobbiesChanged', [summary, summary]);
          fake.emit('LobbyUpdated', view);
          fake.emit('LobbyClosed', { lobbyId: 'l-1', reason: 'hostLeft' });
          fake.emit('MatchStarting', start);
          fake.emit('LobbyUpdated', { lobbyId: 'l-1' });
          fake.close(new Error('gone'));
          yield* Effect.yieldNow;
        }),
      );
      expect(heard).toEqual(['list: 2', 'update: 1', 'closed: hostLeft', 'start: m-1', 'malformed', 'lost: gone']);
      expect(fake.listeners('LobbyUpdated')).toBe(0);
    }).pipe(Effect.provide(linkOver(fake)));
  });
});
