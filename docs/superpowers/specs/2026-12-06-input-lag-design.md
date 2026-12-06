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

`LockstepMatch.run` keeps the simulation just behind the gate instead of anywhere within `(D + 1) × T` of it, by
pacing the frame loop's clock in time rather than in whole ticks:

- **Margin.** After every frame the match reads its margin: how much clock time is left before it would have to wait
  for the next turn, `gateTick + 1 − (tickCount + owed + fraction)` (the clock may run up to a whole tick into the
  gate's own tick). `SpareWindow` keeps the smallest margin over the last `lockstepPacing.spareWindowTicks` (10–20)
  ticks.
- **Clock rate.** `timeScale` is `1 + rateGain × (margin − targetMargin)`, between `minRate` 0.9 and `maxRate` 1.2:
  with margin to spare the clock runs up to 20 % faster, too little to see, and below the target 0.2 of a tick it
  slows down, which builds margin back on a jittery connection. The frame loop (`advanceLockstep`) runs the
  `SimulationRunner` at that scale and tells the match how much clock time it ran beyond real time, which moves the
  remembered margins by as much, so the rate never overshoots on stale readings.
- **Owed ticks.** Ticks the clock asked for while the gate held them back are owed, up to `owedTicks` (3), and run as
  soon as a turn opens the gate; beyond the cap the time is dropped. While ticks are owed the world is drawn at its
  latest tick (`lockstepDrawFraction`), never stepping back to the previous one.
- **Catch-up.** Margin beyond `slackTicks` (5), after a stall or a background tab, is run at once, at most
  `catchUpTicks` (20) whole ticks a frame.

Ticks therefore run on the clock's steady beat and units move as in single player, while each turn's tick runs about
0.2 of a tick (20 ms) after the turn arrives. `heldAtGate` now means the owed ticks reached their cap, which the
online badge only shows when it lasts.

A first version drained the spare in whole extra ticks and waited at the gate for a moment before each turn to run a
turn's tick on arrival. It cut the lag but drew units a tick back during each wait and a tick ahead after each extra
tick: movement looked torn. Pacing the clock in time replaced it.

### Server: 100 ms turns (backend-server)

`MatchOptions` and `appsettings.json` default to `TicksPerTurn` 1 (100 ms turns), `ChecksumEveryTurns` 20 (still
every 2 s) and `ChecksumWindowTurns` 600 (still 60 s). `InputDelayTurns` stays 2: the starting buffer, now 200 ms,
which the clock works off. `MaxCommandsPerTurn` stays 50. The client reads every number from `MatchStarting`, so the
protocol does not change, only the defaults in `docs/multiplayer-protocol.md` and the game's `LOCKSTEP_DEFAULTS`.

## Expected result

A command waits for its turn to close (0–100 ms) and takes effect about 20 ms after the turn arrives: 73–82 ms on
average and 128 ms at most locally (104 ms on average with turns up to 30 ms late), against 400–700 ms before.
Units move 0.16 of a tick every 16 ms frame, as in single player. Exactly zero would need predicting the home
player's commands with rollback, which this does not attempt; immediate visual acknowledgement of a click is the
next step if a difference is still felt.

## Testing

- `lockstep-pace.test.ts`: the pure tick count with owed ticks, the catch-up and the clock rate.
- `lockstep-match.test.ts`: owed ticks run when the next turn arrives; the rate follows the margin; catch-up.
- `lockstep-latency.test.ts` drives `LockstepMatch` through `advanceLockstep` at 60 frames per second against a
  stand-in server closing a turn every 100 ms: clicks take effect within ~150 ms whatever the start-up timing, and
  the drawn game time moves forward every frame by no more than the fastest rate allows, also with late turns.
- Server tests: the new defaults in `MatchStart`.
