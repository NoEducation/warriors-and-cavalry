# The game lobby: castle sites, several computers and teams

After choosing a game against the computer or online, a lobby opens before the match. There the players choose who takes
part, where each castle starts on the map, how good every computer is, and who fights together.

It comes in two pull requests: the rules and the lobby against the computer first, then the same lobby online.

## What the player gets

- A map of the chosen seed with a shield on each castle site (nearly every map has four, the most there can be).
- A row for each of up to four players. The first is the player; the others are computers, each Easy, Medium or Hard.
- Choosing a row and then a site moves that player there. If somebody holds the site, the two swap.
  A computer's swap button (⇄) trades sites with the player at one press. Online, only free sites can be chosen.
- A team from 1 to 4 for everyone. All different is a free-for-all; two and two, or three against one, work as well.
- Start is off while there is one player or one team, and the lobby says why.
- In a match of three or more, a list under the minimap names the players, marks allies and strikes out the fallen.

Raiders and peaceful games keep their small setup screen: they have one castle.

## Rules

- **A site is a slot.** The site's number is the player's slot, so it decides the castle's colour. The players of a match
  are any slots, not only the first ones. Sites nobody takes are open land for everyone.
- **Allies** never fight, cannot be ordered to attack each other, walk through each other's gates, do not take each
  other's gates and towers, and share what they see. Economy, technologies and soldiers stay separate.
- **A castle that falls** takes its player out. While others play on, their soldiers and buildings are removed on the next
  tick: a leaderless army would otherwise stand on the map for ever.
- **The last team standing wins**, also its members whose castles fell. A player who is out keeps watching while an ally
  fights on; the match is over for them when the whole team is out.
- **Computers** fight every other team and march on the nearest enemy Keep. They weigh their army against that one
  enemy's, not against all enemies together, or nobody would ever attack in a match of four.
- **Two players without teams** play exactly as before, with the same checksum.

## The lobby

- `MatchSeat { slot, team, computer }` (`src/sim/match-seat.ts`) is one player's choice; `seatsProblem` says why a list
  of them cannot start; `fitSeats` fits one on a map with fewer sites (computers leave before people).
- `SeatPlan` is the lobby's state without any page elements; `MatchLobby` shows it with `SeatMap` and `SeatRow`.
- The map is made in the world-generation worker without its terrain meshes (a *sketch*), 250 ms after the seed was last
  changed. The lobby can start before the map is drawn, or when it cannot be.
- Every part has a fixed size, so nothing moves under the cursor.

## Online (second pull request)

- A lobby holds up to four people. The host adds computers and changes the map; everyone chooses their own site and team.
- The server keeps the seats and checks them; the start message carries every player's team and the computers.
- Computers run on every client before each tick, from the same world, so their commands need not be sent.
- In a match of three or more, a player who leaves is taken out at the same tick everywhere and the others play on.

## Rejected

- **Choosing colours apart from sites.** The slot is both today, in the simulation, the drawing and the protocol. A
  separate colour would touch all of them for little gain.
- **A fallen player's army fights on under an ally.** It needs rules for shared control and makes losing a castle
  matter less.
- **Playing on after your whole team is out.** The result is known; the end screen lets you look round the map.

How it works:

- **The same screen.** `LobbyForm` holds what every lobby shows. `MatchLobby` fills it from a plan the player changes
  freely; `LobbyRoom` fills it from what the server says and turns every press into a request. A change shows once the
  server's update arrives, so everyone sees the same lobby.
- **The map.** The server makes no maps. The host's game draws the seed and tells the server how many castle sites it
  found; Start stays shut until both agree. A wrong number could only spoil the host's own match.
- **Views in order.** Every change raises the lobby's `revision`, and a client drops an older view.
- **Computers** run in every client's own ticks, after the turn's commands and before the tick. The computer uses the
  simulation's allowed arithmetic and never asks which slot is at home, so it does the same everywhere; the checksums
  would show it if not.
- **Leaving.** In a match that goes on, the server puts a `resign` command for the leaver in the next turn, so the castle
  goes at the same tick for everyone. The others read who left; the leaver may join another lobby at once.
- **Being beaten** ends the match for that player with "Defeat", while the others play on.
