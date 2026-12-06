# Online input lag

## Problem

In an online match a placed building or a unit order takes effect 100–700 ms after the click, even with the server on
the same machine; in single player it takes effect at the next tick. A probe that drove the real `LockstepMatch` and
`SimulationRunner` against a stand-in server closing a 200 ms turn every beat, with 1 ms of network delay, measured:

| Start-up timing | Average | Range |
| --- | --- | --- |
| Client starts ticking as the server starts | ~600 ms | 512–704 ms |
| Same, server beat at another phase | ~400–500 ms | 320–608 ms |
| Client starts well before the server | ~100–200 ms | 16–304 ms |

The network adds nothing measurable. Two causes:

1. **An unused buffer.** A command takes effect when the client's simulation reaches the tick its turn is applied at.
   The client may sit up to `(D + 1) × T` ticks (600 ms) behind the gate and only ever catches up when it falls
   further behind than that. How far behind it actually sits is set by chance at start-up, then kept for the whole
   match, and all of it is input lag. The input delay `D` itself costs nothing once the client runs near the gate: it
   only decides how much buffer the client starts with.
2. **Long turns.** A command waits for its turn to close: 0–200 ms with 200 ms turns.

## Design

### Client: run close to the gate (game-engine)

`LockstepMatch.run` keeps the simulation just behind the gate instead of anywhere within `(D + 1) × T` of it:

- **Owed ticks.** Ticks real time asked for but the gate held back are owed, up to `lockstepOwedTicks` (3), and run as
  soon as the next turn opens the gate. A turn arriving a few milliseconds late then delays one tick by those
  milliseconds instead of losing it, so running right at the gate does not drift backwards. Beyond the cap, time is
  dropped as before (a long stall is handled by the catch-up below).
- **Spare buffer.** The match remembers the smallest distance left to the gate after a frame over the last
  `lockstepSpareWindowTicks` (10) ticks, in two buckets. That minimum is spare: buffer the turns never needed.
- **Draining spare.** While there is spare, the client runs `lockstepDrainRate` (20 %) faster than real time, never
  past the spare, until it is used up: about 2 s to drain 4 ticks, a speed-up too small to see. Draining a tick lowers
  the remembered minimum by one, so the drain never overshoots on stale readings.
- **Catch-up.** Spare beyond `lockstepSlackTicks` (5) is run at once, at most `lockstepCatchUpTicks` (20) extra per
  frame, replacing the old catch-up past `(D + 1) × T + slack`.

On a jittery connection the turns arrive unevenly, the minimum distance stays above zero only by what the jitter
needs, and the client keeps that much; locally it keeps almost none. `heldAtGate` now means ticks are owed, which the
online badge only shows when it lasts.

### Server: 100 ms turns (backend-server)

`MatchOptions` and `appsettings.json` default to `TicksPerTurn` 1 (100 ms turns), `ChecksumEveryTurns` 20 (still
every 2 s) and `ChecksumWindowTurns` 600 (still 60 s). `InputDelayTurns` stays 2: the starting buffer, now 200 ms,
which the client drains. `MaxCommandsPerTurn` stays 50. The client reads every number from `MatchStarting`, so the
protocol does not change, only the defaults in `docs/multiplayer-protocol.md` and the game's `LOCKSTEP_DEFAULTS`.

## Expected result

A command waits for its turn to close (0–100 ms) and is applied at the next tick the client runs: roughly 0–100 ms,
50 ms on average locally, close to single player. Exactly zero would need predicting the home player's commands with
rollback, which this does not attempt; immediate visual acknowledgement of a click is the next step if a difference is
still felt.

## Testing

- `lockstep-pace.test.ts`: the pure tick count with owed ticks, drain and catch-up.
- `lockstep-match.test.ts`: owed ticks run when the next turn arrives; spare drains to near the gate; catch-up.
- A latency test drives `LockstepMatch` with turns closing every 100 ms and checks commands take effect within
  ~150 ms whatever the start-up timing.
- Server tests: the new defaults in `MatchStart`.
