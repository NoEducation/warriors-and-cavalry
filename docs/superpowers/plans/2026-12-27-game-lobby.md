# Plan: the game lobby

Design: `docs/superpowers/specs/2026-12-27-game-lobby-design.md`.

## Pull request 1: rules, and the lobby against the computer

1. `Teams` and the match outcome by team; `MatchSetup.teams` and its check; the checksum covers teams only when some
   players are allied.
2. Allies in every rule that asks who is an enemy: fighting, orders, gates, captures, workers' fear, repairs, sight.
3. A fallen castle is cleared on the next tick while the match goes on.
4. The computer: enemies by team, the nearest Keep, its army weighed against that enemy.
5. Seats from the game type to the world: `MatchSeat`, `matchPlayers`, `WorldAssembler`, `ComputerSeats`.
6. Map sketches from the worker, `MapCharts`.
7. `SeatPlan`, `SeatMap`, `SeatRow`, `MatchLobby`; the start menu opens it for a game against the computer.
8. `MatchRoster` under the minimap.
9. Tests for each, whole headless matches with four computers, screenshots in both languages.

## Pull request 2: online

1. Protocol: seats, teams and computers in the lobby and the start message; the document and the fixtures.
2. Server: lobbies of four, the seat rules, a leaver taken out of a running match.
3. Client: computers inside the lockstep match, the lobby screen with people in its rows.
4. A match of two real clients with a computer, from one lobby to its end.
