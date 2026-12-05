import { describe, expect, it } from '@effect/vitest';
import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import * as Layer from 'effect/Layer';
import type * as Scope from 'effect/Scope';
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
    { slot: 0, displayName: 'Tab A' },
    { slot: 1, displayName: 'Tab B' },
  ],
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
  it.effect('says Hello with the protocol version and the name, and keeps the player id', () => {
    const fake = new FakeHub();
    return Effect.gen(function* () {
      const id = yield* withSession((session) => Effect.succeed(session.playerId));
      expect(id).toBe('p-1');
      expect(fake.invoked[0]).toEqual(['Hello', { protocolVersion: 1, displayName: 'Tab B' }]);
    }).pipe(Effect.provide(linkOver(fake)));
  });

  it.effect('quickMatch asks for a match and succeeds with the MatchStarting that follows', () => {
    const fake = new FakeHub();
    return Effect.gen(function* () {
      const got = yield* withSession((session) =>
        Effect.gen(function* () {
          const waiting = yield* Effect.forkChild(session.quickMatch);
          yield* Effect.yieldNow;
          expect(fake.invoked.map(([method]) => method)).toEqual(['Hello', 'JoinQuickMatch']);
          fake.emit('MatchStarting', start);
          return yield* Fiber.join(waiting);
        }),
      );
      expect(got).toEqual(start);
    }).pipe(Effect.provide(linkOver(fake)));
  });

  it.effect('quickMatch fails with ConnectionLost when the connection closes while waiting', () => {
    const fake = new FakeHub();
    return Effect.gen(function* () {
      const error = yield* withSession((session) =>
        Effect.gen(function* () {
          const waiting = yield* Effect.forkChild(Effect.flip(session.quickMatch));
          yield* Effect.yieldNow;
          fake.close(new Error('gone'));
          return yield* Fiber.join(waiting);
        }),
      );
      expect(error).toMatchObject({ _tag: 'ConnectionLost', message: 'gone' });
    }).pipe(Effect.provide(linkOver(fake)));
  });

  it.effect('follow hands over its own match’s turns and every kind of end', () => {
    const fake = new FakeHub();
    const turns: TurnClosed[] = [];
    const ends: MatchEnd[] = [];
    return Effect.gen(function* () {
      yield* withSession((session) =>
        Effect.gen(function* () {
          yield* session.follow(MATCH, { onTurn: (turn) => turns.push(turn), onEnd: (end) => ends.push(end) });
          yield* Effect.yieldNow;
          fake.emit('TurnClosed', { matchId: MATCH, number: 0, commands: [] });
          fake.emit('TurnClosed', { matchId: 'other', number: 0, commands: [] });
          fake.emit('TurnClosed', { matchId: MATCH, number: 1, commands: [{ slot: 0, command: { type: 'nope' } }] });
          fake.emit('Desynced', { matchId: MATCH, tick: 20, checksums: [] });
          fake.emit('PlayerLeft', { matchId: MATCH, slot: 0, reason: 'left' });
          fake.emit('MatchAborted', { matchId: MATCH, reason: 'ReadyTimeout' });
          fake.close();
          yield* Effect.yieldNow;
        }),
      );
      expect(turns).toEqual([{ matchId: MATCH, number: 0, commands: [] }]);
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
    fake.refusals.set('Hello', 'HubException: ProtocolMismatch:2');
    return Effect.gen(function* () {
      const error = yield* Effect.flip(withSession(() => Effect.void));
      expect(error).toMatchObject({ _tag: 'HubCallFailed', method: 'Hello' });
      expect(error.message).toContain('ProtocolMismatch');
    }).pipe(Effect.provide(linkOver(fake)));
  });
});
