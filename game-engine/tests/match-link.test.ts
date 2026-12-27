import { describe, expect, it } from '@effect/vitest';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import type * as Scope from 'effect/Scope';
import { BUILD_ID } from '../src/multiplayer/build-id';
import { HubConnection } from '../src/multiplayer/hub-connection';
import type { MatchEnd } from '../src/multiplayer/match-events';
import type { HubCallFailed, ServerUnreachable } from '../src/multiplayer/hub-errors';
import { MatchLink, type OnlineSession } from '../src/multiplayer/match-link';
import type { TurnClosed } from '../src/multiplayer/protocol';
import { FakeHub } from './fake-hub';

const MATCH = 'm-1';
const start = {
  matchId: MATCH,
  seed: 4711,
  players: [
    { slot: 0, displayName: 'Tab A', team: 1 },
    { slot: 1, displayName: 'Tab B', team: 2 },
  ],
  computers: [],
  yourSlot: 1,
  ticksPerTurn: 2,
  inputDelayTurns: 2,
  checksumEveryTurns: 10,
};

function linkOver(fake: FakeHub): Layer.Layer<MatchLink> {
  fake.replies.set('Hello', { playerId: 'p-1' });
  return MatchLink.layer.pipe(Layer.provide(HubConnection.layerWith(() => fake.raw)));
}

/** Opens a session as `Tab B` in its own scope and runs `use` with it. */
function withSession<A, E>(
  use: (session: OnlineSession) => Effect.Effect<A, E, Scope.Scope>,
): Effect.Effect<A, E | ServerUnreachable | HubCallFailed, MatchLink> {
  return Effect.scoped(
    Effect.gen(function* () {
      const link = yield* MatchLink;
      return yield* use(yield* link.open('Tab B'));
    }),
  );
}

describe('MatchLink', () => {
  it.effect('says Hello with the protocol version, the build and the name, and keeps the player id', () => {
    const fake = new FakeHub();
    return Effect.gen(function* () {
      const id = yield* withSession((session) => Effect.succeed(session.playerId));
      expect(id).toBe('p-1');
      expect(fake.invoked[0]).toEqual(['Hello', { protocolVersion: 4, buildId: BUILD_ID, displayName: 'Tab B' }]);
    }).pipe(Effect.provide(linkOver(fake)));
  });

  it.effect('rename says Hello again with the new name', () => {
    const fake = new FakeHub();
    return Effect.gen(function* () {
      yield* withSession((session) => session.rename('Ann'));
      expect(fake.invoked[1]).toEqual(['Hello', { protocolVersion: 4, buildId: BUILD_ID, displayName: 'Ann' }]);
    }).pipe(Effect.provide(linkOver(fake)));
  });

  it.effect('follow hands over its own match’s turns and every kind of end', () => {
    const fake = new FakeHub();
    const turns: TurnClosed[] = [];
    const ends: MatchEnd[] = [];
    const left: number[] = [];
    return Effect.gen(function* () {
      yield* withSession((session) =>
        Effect.gen(function* () {
          yield* session.follow(MATCH, { onTurn: (turn) => turns.push(turn), onLeft: (notice) => left.push(notice.slot), onEnd: (end) => ends.push(end) });
          yield* Effect.yieldNow;
          fake.emit('TurnClosed', { matchId: MATCH, number: 0, commands: [] });
          fake.emit('TurnClosed', { matchId: 'other', number: 0, commands: [] });
          fake.emit('TurnClosed', { matchId: MATCH, number: 1, commands: [{ slot: 0, command: { type: 'nope' } }] });
          fake.emit('TurnClosed', { matchId: MATCH, number: 2, commands: [{ command: { type: 'nope' } }] });
          fake.emit('Desynced', { matchId: MATCH, tick: 20, checksums: [] });
          fake.emit('PlayerLeft', { matchId: MATCH, slot: 3, reason: 'left', over: false });
          fake.emit('PlayerLeft', { matchId: MATCH, slot: 0, reason: 'left', over: true });
          fake.emit('MatchAborted', { matchId: MATCH, reason: 'ReadyTimeout' });
          fake.close();
          yield* Effect.yieldNow;
        }),
      );
      // A malformed command is checked later, on its own; a turn entry without a slot is a broken message.
      expect(turns).toEqual([
        { matchId: MATCH, number: 0, commands: [] },
        { matchId: MATCH, number: 1, commands: [{ slot: 0, command: { type: 'nope' } }] },
      ]);
      expect(left).toEqual([3]);
      expect(ends.map((end) => end.kind)).toEqual(['protocolError', 'desynced', 'opponentLeft', 'aborted', 'connectionLost']);
    }).pipe(Effect.provide(linkOver(fake)));
  });

  it.effect('sends the match calls with the match id', () => {
    const fake = new FakeHub();
    return Effect.gen(function* () {
      yield* withSession((session) =>
        Effect.gen(function* () {
          yield* session.ready(MATCH);
          yield* session.submit(MATCH, { type: 'demolish', objectId: 3 });
          yield* session.reportChecksum(MATCH, { tick: 20, checksum: 99 });
          yield* session.leave(MATCH);
        }),
      );
      expect(fake.invoked.slice(1)).toEqual([
        ['MatchReady', { matchId: MATCH }],
        ['SubmitCommand', { matchId: MATCH, command: { type: 'demolish', objectId: 3 } }],
        ['ReportChecksum', { matchId: MATCH, tick: 20, checksum: 99 }],
        ['LeaveMatch', { matchId: MATCH }],
      ]);
    }).pipe(Effect.provide(linkOver(fake)));
  });

  it.effect('fails with HubCallFailed when the server refuses Hello', () => {
    const fake = new FakeHub();
    fake.rejections.set('Hello', 'HubException: ProtocolMismatch:3');
    return Effect.gen(function* () {
      const error = yield* Effect.flip(withSession(() => Effect.void));
      expect(error).toMatchObject({ _tag: 'HubCallFailed', method: 'Hello' });
      expect(error.message).toContain('ProtocolMismatch');
    }).pipe(Effect.provide(linkOver(fake)));
  });
});
